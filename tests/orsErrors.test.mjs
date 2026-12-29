import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyOrsError,
  isTransientOrsStatus,
} from "../app/services/orsErrors.ts";

const unroutablePoint = (index) =>
  JSON.stringify({
    error: {
      code: 2010,
      message: `Could not find routable point within a radius of 350.0 meters of specified coordinate ${index}: 4.35 50.85.`,
    },
  });

test("only blames the start location when the first coordinate is unroutable", () => {
  assert.equal(
    classifyOrsError(404, unroutablePoint(0)).kind,
    "invalid-start-location",
  );
  assert.equal(classifyOrsError(404, unroutablePoint(3)).kind, "no-route");
  assert.equal(
    classifyOrsError(400, "Could not find routable point").kind,
    "invalid-start-location",
  );
});

test("classifies disconnected points as a missing route, not a bad request", () => {
  const error = classifyOrsError(
    404,
    '{"error":{"code":2009,"message":"Route could not be found - Unable to find a route between points 1 (4.35 50.85) and 2 (4.36 50.86)."}}',
  );

  assert.equal(error.kind, "no-route");
});

test("classifies ORS 404 code 2010 as an invalid start location", () => {
  const error = classifyOrsError(
    404,
    '{"error":{"code":2010,"message":"Cannot find point 0: 53.956,2.911"}}',
  );

  assert.equal(error.kind, "invalid-start-location");
  assert.equal(error.status, 404);
  assert.equal(isTransientOrsStatus(error.status), false);
});

test("classifies quota exhaustion without marking it retryable", () => {
  const error = classifyOrsError(403, "Quota exceeded");

  assert.equal(error.kind, "quota");
  assert.equal(isTransientOrsStatus(error.status), false);
});

test("classifies a retired ORS endpoint as service unavailable", () => {
  const error = classifyOrsError(410, "Deprecated API URL");

  assert.equal(error.kind, "unavailable");
  assert.equal(error.status, 410);
});

test("preserves upstream 429 retry-after information", () => {
  const error = classifyOrsError(429, "Rate limit reached", "30");

  assert.equal(error.kind, "rate-limited");
  assert.equal(error.retryAfter, "30");
  assert.equal(isTransientOrsStatus(error.status), false);
});

test("classifies gateway and infrastructure errors as transient", () => {
  for (const status of [500, 502, 503, 504]) {
    const error = classifyOrsError(status, "Upstream failure");

    assert.equal(error.kind, "unavailable");
    assert.equal(isTransientOrsStatus(status), true);
  }
});

test("does not classify unrelated client errors as transient", () => {
  const error = classifyOrsError(400, "Invalid request body");

  assert.equal(error.kind, "invalid-request");
  assert.equal(isTransientOrsStatus(400), false);
});

test("keeps coordinates out of error messages", () => {
  for (const text of [
    unroutablePoint(0),
    "Cannot find point 0: 53.956,2.911",
    "No route between points 1 (-4.35 50.85) and 2 (1.0E-4 -50.86).",
  ]) {
    const { message } = classifyOrsError(404, text);

    assert.match(message, /\[coordinates\]/);
    assert.doesNotMatch(message, /50\.8|53\.9|2\.911|4\.35|1\.0E/);
  }
});
