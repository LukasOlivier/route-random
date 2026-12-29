import { RouteServiceError } from "@/app/services/orsErrors";
import { RouteGenerationError } from "@/app/services/orsService";
import {
  RateLimitExceededError,
  RateLimitUnavailableError,
} from "@/app/utils/rateLimitErrors";

export interface ErrorResponse {
  status: number;
  body: { errorCode?: string; error: string };
  headers?: Record<string, string>;
}

const ROUTE_NOT_FOUND: ErrorResponse = {
  status: 400,
  body: {
    errorCode: "route_not_found",
    error:
      "Could not find a loop with the requested distance and quality near this location. Try a different starting point or distance.",
  },
};

function describeServiceError(error: RouteServiceError): ErrorResponse {
  switch (error.kind) {
    case "invalid-start-location":
      return {
        status: 400,
        body: {
          errorCode: "invalid_start_location",
          error:
            "The selected starting location is not near a walkable route. Please choose a different starting point.",
        },
      };
    case "no-route":
      return ROUTE_NOT_FOUND;
    case "invalid-request":
      return {
        status: 400,
        body: {
          errorCode: "invalid_route_request",
          error: "Invalid route request.",
        },
      };
    case "rate-limited":
      return {
        status: 429,
        body: {
          errorCode: "route_rate_limited",
          error: "The route service is rate limited. Please try again later.",
        },
        ...(error.retryAfter
          ? { headers: { "Retry-After": error.retryAfter } }
          : {}),
      };
    case "quota":
    case "unavailable":
      return {
        status: 503,
        body: {
          errorCode:
            error.kind === "quota"
              ? "route_quota_exceeded"
              : "route_service_unavailable",
          error: "Route service unavailable. Please try again later.",
        },
      };
  }
}

/** Maps anything thrown during route generation to a client-safe response. */
export function describeGenerationError(error: unknown): ErrorResponse {
  if (error instanceof RouteServiceError) return describeServiceError(error);
  if (error instanceof RouteGenerationError) return ROUTE_NOT_FOUND;

  if (error instanceof RateLimitExceededError) {
    const { limit, remaining, reset } = error.decision;
    return {
      status: 429,
      body: {
        errorCode: "client_rate_limited",
        error: "Too many route generation attempts. Please try again later.",
      },
      headers: {
        "Retry-After": String(
          Math.max(1, Math.ceil((reset - Date.now()) / 1000)),
        ),
        "X-RateLimit-Limit": String(limit),
        "X-RateLimit-Remaining": String(remaining),
        "X-RateLimit-Reset": String(Math.floor(reset / 1000)),
      },
    };
  }

  if (error instanceof RateLimitUnavailableError) {
    return {
      status: 503,
      body: {
        errorCode: "route_service_unavailable",
        error:
          "Route generation is temporarily unavailable. Please try again later.",
      },
    };
  }

  return { status: 500, body: { error: "Internal server error" } };
}
