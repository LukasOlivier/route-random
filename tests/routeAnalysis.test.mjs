import assert from "node:assert/strict";
import test from "node:test";
import { getRouteSegmentsWithOverlaps } from "../app/utils/routeAnalysis.ts";

const overlapCount = (coordinates) =>
  getRouteSegmentsWithOverlaps(coordinates).overlappingSegments.length;

test("does not mark where a clean loop starts and ends as an overlap", () => {
  assert.equal(
    overlapCount([
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ]),
    0,
  );
});

test("marks a stretch at the start that is walked twice", () => {
  assert.ok(
    overlapCount([
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 1],
      [0, 1],
      [0, 0],
    ]) >= 2,
  );
});

test("handles an empty route", () => {
  assert.equal(overlapCount([]), 0);
});
