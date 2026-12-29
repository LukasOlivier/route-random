import assert from "node:assert/strict";
import test from "node:test";
import {
  generateRectangleRoute,
  generateRoundTripRoute,
  RouteGenerationError,
} from "../app/services/orsService.ts";
import { RouteServiceError } from "../app/services/orsErrors.ts";
import { distanceBetweenLonLat } from "../app/utils/routeQuality.ts";

function routeResponse(distance = 1_000) {
  return new Response(
    JSON.stringify({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {
            segments: [
              { distance: distance / 4 },
              { distance: distance / 4 },
              { distance: distance / 4 },
              { distance: distance / 4 },
            ],
          },
          geometry: {
            type: "LineString",
            coordinates: [
              [0, 0, 12],
              [0.002, 0, 13],
              [0.002, 0.002, 14],
              [0, 0.002, 13],
              [0, 0, 12],
            ],
          },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

async function withMockedFetch(mock, callback) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    return await callback();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("retries a successful ORS 500 response only once", async () => {
  let calls = 0;
  const route = await withMockedFetch(
    async (url) => {
      calls += 1;
      assert.equal(
        url,
        "https://api.heigit.org/openrouteservice/v2/directions/foot-hiking/geojson",
      );
      return calls === 1
        ? new Response("upstream failure", { status: 500 })
        : routeResponse();
    },
    () => generateRoundTripRoute(0, 0, 1_000, "test-key"),
  );

  assert.equal(calls, 2);
  assert.equal(route.distance, 1_000);
  assert.deepEqual(route.coordinates[0], [0, 0]);
});

test("returns the closest valid round-trip candidate after exhausting attempts", async () => {
  const distances = [6_400, 5_500, 4_400, 5_800, 5_400];
  let calls = 0;
  const route = await withMockedFetch(
    async () => routeResponse(distances[calls++]),
    () => generateRoundTripRoute(0, 0, 5_000, "test-key"),
  );

  assert.equal(calls, 5);
  assert.equal(route.distance, 5_400);
  assert.equal(route.generationSummary.selectedAttempt.outcome, "fallback");
});

test("returns the closest valid rectangle candidate after exhausting attempts", async () => {
  const distances = [7_000, 6_000, 5_500, 4_500, 6_000, 5_400];
  let calls = 0;
  const route = await withMockedFetch(
    async () => routeResponse(distances[calls++]),
    () => generateRectangleRoute(0, 0, 5_000, "test-key"),
  );

  assert.equal(calls, 6);
  assert.equal(route.distance, 5_400);
  assert.equal(route.generationSummary.selectedAttempt.outcome, "fallback");
});

test("does not return an out-of-tolerance candidate that fails route-quality checks", async () => {
  const invalidQualityResponse = () =>
    new Response(
      JSON.stringify({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {
              segments: [{ distance: 1_000 }],
            },
            geometry: {
              type: "LineString",
              coordinates: [
                [0, 0, 12],
                [0.002, 0, 13],
                [0, 0, 12],
                [0.002, 0, 13],
                [0, 0, 12],
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );

  let calls = 0;
  await withMockedFetch(
    async () => {
      calls += 1;
      return invalidQualityResponse();
    },
    async () => {
      await assert.rejects(
        generateRoundTripRoute(0, 0, 5_000, "test-key"),
        RouteGenerationError,
      );
    },
  );

  assert.equal(calls, 5);
});

test("tries another rectangle when a generated corner is unroutable or unreachable", async () => {
  const failures = [
    '{"error":{"code":2010,"message":"Could not find routable point within a radius of 350.0 meters of specified coordinate 2: 0.0 0.1."}}',
    '{"error":{"code":2009,"message":"Route could not be found - Unable to find a route between points 1 (0.0 0.0) and 2 (0.0 0.1)."}}',
  ];
  let calls = 0;
  const route = await withMockedFetch(
    async () => {
      const failure = failures[calls++];
      return failure
        ? new Response(failure, { status: 404 })
        : routeResponse(5_000);
    },
    () => generateRectangleRoute(0, 0, 5_000, "test-key"),
  );

  assert.equal(calls, 3);
  assert.equal(route.distance, 5_000);
});

test("tries every direction when only one of them is routable", async () => {
  const tried = new Set();
  const route = await withMockedFetch(
    async (_url, { body }) => {
      const [start, , corner, opposite] = JSON.parse(body).coordinates;
      tried.add(`${corner}`);
      // Only the south-east quadrant is on land.
      return opposite[0] > start[0] && opposite[1] < start[1]
        ? routeResponse(5_000)
        : new Response(
            '{"error":{"code":2010,"message":"specified coordinate 2: x"}}',
            { status: 404 },
          );
    },
    () => generateRectangleRoute(0, 0, 5_000, "test-key"),
  );

  assert.equal(route.distance, 5_000);
  assert.equal(tried.size, route.generationSummary.attempts.length);
});

test("keeps the direction when only the distance is off", async () => {
  const headings = [];
  await withMockedFetch(
    async (_url, { body }) => {
      const [start, , corner] = JSON.parse(body).coordinates;
      headings.push(
        [0, 1].map((axis) => Math.sign(corner[axis] - start[axis])).join(),
      );
      return routeResponse(headings.length < 3 ? 6_000 : 5_000);
    },
    () => generateRectangleRoute(0, 0, 5_000, "test-key"),
  );

  assert.equal(headings.length, 3);
  assert.equal(new Set(headings).size, 1);
});

test("keeps an already found route when ORS starts rate limiting", async () => {
  let calls = 0;
  const route = await withMockedFetch(
    async () =>
      calls++ === 0
        ? routeResponse(5_600)
        : new Response("rate limited", { status: 429 }),
    () => generateRoundTripRoute(0, 0, 5_000, "test-key"),
  );

  assert.equal(calls, 2);
  assert.equal(route.distance, 5_600);
  assert.equal(route.generationSummary.selectedAttempt.outcome, "fallback");
});

test("never requests a loop longer than ORS allows", async () => {
  const perimeters = [];
  await withMockedFetch(
    async (_url, { body }) => {
      const { coordinates } = JSON.parse(body);
      perimeters.push(
        coordinates
          .slice(1)
          .reduce(
            (sum, point, index) =>
              sum + distanceBetweenLonLat(coordinates[index], point),
            0,
          ),
      );
      return routeResponse(80_000);
    },
    () => generateRectangleRoute(0, 0, 120_000, "test-key"),
  );

  assert.equal(perimeters.length, 6);
  assert.ok(Math.max(...perimeters) <= 100_000);
});

test("does not retry quota or rate-limit responses", async () => {
  for (const [status, kind] of [
    [403, "quota"],
    [429, "rate-limited"],
  ]) {
    let calls = 0;
    await withMockedFetch(
      async () => {
        calls += 1;
        return new Response("upstream rejected", {
          status,
          headers: status === 429 ? { "Retry-After": "45" } : undefined,
        });
      },
      async () => {
        await assert.rejects(
          generateRoundTripRoute(0, 0, 1_000, "test-key"),
          (error) => {
            assert.ok(error instanceof RouteServiceError);
            assert.equal(error.kind, kind);
            if (status === 429) assert.equal(error.retryAfter, "45");
            return true;
          },
        );
      },
    );
    assert.equal(calls, 1);
  }
});

test("does not repeat requests for an unroutable fixed start point", async () => {
  let calls = 0;
  await withMockedFetch(
    async () => {
      calls += 1;
      return new Response(
        "Could not find routable point within a radius of 350.0 meters",
        { status: 400 },
      );
    },
    async () => {
      await assert.rejects(
        generateRoundTripRoute(0, 0, 1_000, "test-key"),
        (error) =>
          error instanceof RouteServiceError &&
          error.kind === "invalid-start-location",
      );
    },
  );

  assert.equal(calls, 1);
});

test("treats an ORS point-not-found 404 as an invalid start without retrying", async () => {
  let calls = 0;
  await withMockedFetch(
    async () => {
      calls += 1;
      return new Response(
        '{"error":{"code":2010,"message":"Cannot find point 0: 53.956,2.911"}}',
        { status: 404 },
      );
    },
    async () => {
      await assert.rejects(
        generateRoundTripRoute(53.956, 2.911, 1_000, "test-key"),
        (error) =>
          error instanceof RouteServiceError &&
          error.kind === "invalid-start-location",
      );
    },
  );

  assert.equal(calls, 1);
});

test("stops after one transient retry for 500, 502 and 504 failures", async () => {
  for (const status of [500, 502, 504]) {
    let calls = 0;
    await withMockedFetch(
      async () => {
        calls += 1;
        return new Response("upstream failure", { status });
      },
      async () => {
        await assert.rejects(
          generateRoundTripRoute(0, 0, 1_000, "test-key"),
          (error) =>
            error instanceof RouteServiceError && error.kind === "unavailable",
        );
      },
    );
    assert.equal(calls, 2);
  }

  let blockedCalls = 0;
  await withMockedFetch(
    async () => {
      blockedCalls += 1;
      return new Response("should not be called", { status: 500 });
    },
    async () => {
      await assert.rejects(
        generateRoundTripRoute(0, 0, 1_000, "test-key"),
        (error) =>
          error instanceof RouteServiceError && error.kind === "unavailable",
      );
    },
  );
  assert.equal(blockedCalls, 0);
});
