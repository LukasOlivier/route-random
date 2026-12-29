import assert from "node:assert/strict";
import test from "node:test";
import {
  getRouteRequestValidationError,
  isValidStartLocation,
  parseRouteRequest,
  withoutLocation,
} from "../app/utils/routeRequestValidation.ts";

test("validates starting points as latitude/longitude", () => {
  assert.equal(isValidStartLocation([40.7, -74]), true);
  assert.equal(isValidStartLocation({ lat: 40.7, lng: -74 }), true);
  assert.equal(isValidStartLocation([151.2, -33.8]), false);
  assert.equal(isValidStartLocation([Number.NaN, 0]), false);
  assert.equal(isValidStartLocation({ lat: 91, lng: 0 }), false);
});

test("rejects malformed or unordered regeneration waypoints", () => {
  assert.match(
    getRouteRequestValidationError({
      regenerate: true,
      waypoints: [
        [-33.8, 151.2],
        [0, 0],
      ],
    }),
    /longitude\/latitude/i,
  );
  assert.match(
    getRouteRequestValidationError({
      regenerate: true,
      waypoints: [[151.2, -33.8]],
    }),
    /between 2 and 50/i,
  );
});

test("requires finite positive distances and recognized patterns", () => {
  const validStart = [40.7, -74];

  assert.match(
    getRouteRequestValidationError({
      startLocation: validStart,
      distance: Number.NaN,
    }),
    /distance/i,
  );
  assert.match(
    getRouteRequestValidationError({
      startLocation: validStart,
      distance: 5,
      pattern: "unexpected",
    }),
    /pattern/i,
  );
  assert.equal(
    getRouteRequestValidationError({
      startLocation: validStart,
      distance: 5,
      pattern: "circle",
    }),
    undefined,
  );
});

test("normalizes requests to longitude-first coordinates", () => {
  const expected = {
    request: {
      kind: "loop",
      start: [-74, 40.7],
      distanceKm: 5,
      pattern: "all",
      pace: "walking",
    },
  };

  assert.deepEqual(
    parseRouteRequest({ startLocation: [40.7, -74], distance: 5 }),
    expected,
  );
  assert.deepEqual(
    parseRouteRequest({ startLocation: { lat: 40.7, lng: -74 }, distance: 5 }),
    expected,
  );
  assert.ok("error" in parseRouteRequest(null));
  assert.ok("error" in parseRouteRequest([]));
});

test("passes on a recognized pace and rejects others", () => {
  const loop = { startLocation: [40.7, -74], distance: 5 };
  const regeneration = {
    regenerate: true,
    waypoints: [
      [-74, 40.7],
      [-74.1, 40.7],
    ],
  };

  for (const body of [loop, regeneration]) {
    assert.equal(
      parseRouteRequest({ ...body, pace: "cycling" }).request.pace,
      "cycling",
    );
    assert.equal(parseRouteRequest(body).request.pace, "walking");
    assert.match(parseRouteRequest({ ...body, pace: "flying" }).error, /pace/i);
  }
});

test("leaves every location out of what is stored about a request", () => {
  const stored = (body) => withoutLocation(parseRouteRequest(body).request);

  assert.deepEqual(stored({ startLocation: [40.7, -74], distance: 5 }), {
    distance: 5,
    pattern: "all",
    pace: "walking",
  });
  assert.deepEqual(
    stored({
      regenerate: true,
      waypoints: [
        [-74, 40.7],
        [-74.1, 40.7],
      ],
    }),
    { regenerate: true, waypointCount: 2, pace: "walking" },
  );
});
