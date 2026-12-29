import assert from "node:assert/strict";
import test from "node:test";
import { cleanRuns } from "../scripts/cleanRuns.ts";
import { stripRunLocations } from "../scripts/stripRunLocations.ts";

const loopRun = {
  status: "failed",
  requestBody: {
    startLocation: { lat: 50.8512, lng: 4.3521 },
    distance: 5.5,
    pattern: "circle",
    pace: "running",
  },
  errorMessage:
    "Invalid start location: specified coordinate 0: 4.3521 50.8512",
  route: { distance: 5512.3, elevationGain: 40, waypointCount: 7 },
  generationSummary: {
    targetDistance: 5500,
    attempts: [
      { factor: 0.82, seed: 12, errorMessage: "Cannot find point 0: 50.8512" },
    ],
  },
};

test("removes locations from a run and keeps its statistics", () => {
  const stripped = stripRunLocations(loopRun);

  assert.doesNotMatch(JSON.stringify(stripped), /50\.85|4\.35|startLocation/);
  assert.deepEqual(stripped.requestBody, {
    distance: 5.5,
    pattern: "circle",
    pace: "running",
  });
  assert.deepEqual(stripped.route, loopRun.route);
  assert.equal(stripped.generationSummary.attempts[0].factor, 0.82);
  assert.equal(stripped.generationSummary.attempts[0].seed, 12);
  assert.deepEqual(stripRunLocations(stripped), stripped);
});

test("replaces waypoints by their count and drops unparsed requests", () => {
  const regeneration = stripRunLocations({
    status: "success",
    requestBody: {
      regenerate: true,
      waypoints: [
        [4.35, 50.85],
        [4.36, 50.86],
      ],
    },
  });

  assert.deepEqual(regeneration.requestBody, {
    regenerate: true,
    waypointCount: 2,
  });
  assert.deepEqual(stripRunLocations(regeneration), regeneration);
  assert.deepEqual(
    stripRunLocations({ status: "failed", requestBody: '{"lat":50.85' }),
    { status: "failed", requestBody: {} },
  );
});

test("only writes to the database when asked to", async () => {
  const run = async (apply) => {
    const writes = [];
    const result = await cleanRuns(async (text, params) => {
      if (text.startsWith("UPDATE")) {
        writes.push(...JSON.parse(params[0]));
        return [];
      }
      return params[0].startsWith("0000")
        ? [
            { id: "a", payload: loopRun },
            { id: "b", payload: stripRunLocations(loopRun) },
          ]
        : [];
    }, apply);
    return { ...result, writes };
  };

  const dryRun = await run(false);
  assert.equal(dryRun.checked, 2);
  assert.equal(dryRun.changed, 1);
  assert.deepEqual(dryRun.writes, []);

  assert.deepEqual((await run(true)).writes, [
    { id: "a", payload: stripRunLocations(loopRun) },
  ]);
});
