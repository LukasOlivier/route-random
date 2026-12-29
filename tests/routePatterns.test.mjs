import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRectangleWaypoints,
  pickEvenlySpacedWaypoints,
} from "../app/utils/routePatterns.ts";
import {
  distanceBetweenLonLat,
  isValidLonLat,
} from "../app/utils/routeQuality.ts";
import {
  isRequestedRoundTripDistanceTooLong,
  MAX_REQUESTED_ROUND_TRIP_DISTANCE_KM,
} from "../app/utils/routeCalculations.ts";

test("builds a closed rectangle with the requested perimeter in every direction", () => {
  for (const heading of [0, 1, 2, 3]) {
    const waypoints = buildRectangleWaypoints(51, 4, 6_000, heading);
    const perimeter = waypoints
      .slice(1)
      .reduce(
        (sum, point, index) =>
          sum + distanceBetweenLonLat(waypoints[index], point),
        0,
      );

    assert.deepEqual(waypoints[0], waypoints.at(-1));
    assert.ok(Math.abs(perimeter - 6_000) < 30, `perimeter ${perimeter}`);
  }
});

test("keeps rectangles valid across the antimeridian", () => {
  for (const [heading, longitude] of [
    [1, 179.999],
    [3, -179.999],
  ]) {
    assert.ok(
      buildRectangleWaypoints(-17, longitude, 6_000, heading).every(
        isValidLonLat,
      ),
    );
  }
});

test("spaces waypoints by distance rather than by point index", () => {
  // A dense first kilometer followed by a sparse rest.
  const path = [];
  for (let i = 0; i < 100; i += 1) path.push([i * 0.0001, 0]);
  for (let i = 1; i <= 9; i += 1) path.push([i * 0.01, 0]);

  const waypoints = pickEvenlySpacedWaypoints(path, 2);

  assert.deepEqual(waypoints, [
    [0, 0],
    [0.03, 0],
    [0.06, 0],
    [0.09, 0],
  ]);
});

test("accepts the maximum distance it advertises", () => {
  const maximum = MAX_REQUESTED_ROUND_TRIP_DISTANCE_KM;
  assert.equal(Number(maximum.toFixed(0)), maximum);
  assert.equal(isRequestedRoundTripDistanceTooLong(maximum), false);
  assert.equal(isRequestedRoundTripDistanceTooLong(maximum + 1), true);
});
