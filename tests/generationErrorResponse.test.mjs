import assert from "node:assert/strict";
import test from "node:test";
import { describeGenerationError } from "../app/api/generateroute/errorResponse.ts";
import { RouteServiceError } from "../app/services/orsErrors.ts";
import { RouteGenerationError } from "../app/services/orsService.ts";
import {
  RateLimitExceededError,
  RateLimitUnavailableError,
} from "../app/utils/rateLimitErrors.ts";

test("maps every failure to its status and error code", () => {
  for (const [error, status, errorCode] of [
    [
      new RouteServiceError("", "invalid-start-location"),
      400,
      "invalid_start_location",
    ],
    [new RouteServiceError("", "no-route"), 400, "route_not_found"],
    [
      new RouteServiceError("", "invalid-request"),
      400,
      "invalid_route_request",
    ],
    [new RouteServiceError("", "rate-limited"), 429, "route_rate_limited"],
    [new RouteServiceError("", "quota"), 503, "route_quota_exceeded"],
    [
      new RouteServiceError("", "unavailable"),
      503,
      "route_service_unavailable",
    ],
    [new RouteGenerationError("", {}), 400, "route_not_found"],
    [new RateLimitUnavailableError(), 503, "route_service_unavailable"],
    [new Error("secret detail"), 500, undefined],
  ]) {
    const response = describeGenerationError(error);
    assert.equal(response.status, status);
    assert.equal(response.body.errorCode, errorCode);
    assert.doesNotMatch(response.body.error, /secret/);
  }
});

test("tells rate-limited clients when to retry", () => {
  const upstream = describeGenerationError(
    new RouteServiceError("", "rate-limited", 429, "45"),
  );
  const own = describeGenerationError(
    new RateLimitExceededError({
      allowed: false,
      limit: 10,
      remaining: 0,
      reset: Date.now() + 30_000,
    }),
  );

  assert.equal(upstream.headers["Retry-After"], "45");
  assert.equal(upstream.body.errorCode, "route_rate_limited");
  assert.equal(own.body.errorCode, "client_rate_limited");
  assert.equal(own.headers["Retry-After"], "30");
  assert.equal(own.headers["X-RateLimit-Limit"], "10");
});
