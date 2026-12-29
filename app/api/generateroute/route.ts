import { NextRequest, NextResponse, after } from "next/server";
import { RouteServiceError } from "@/app/services/orsErrors";
import {
  generateRectangleRoute,
  generateRoundTripRoute,
  generateWaypointRoute,
  RouteGenerationError,
} from "@/app/services/orsService";
import type { RouteResponse, RouteType } from "@/app/services/orsTypes";
import { notifyDiscord } from "@/app/utils/discordNotifications";
import { checkRouteGenerationRateLimit } from "@/app/utils/rateLimit";
import { RateLimitExceededError } from "@/app/utils/rateLimitErrors";
import { RequestDeduplicator } from "@/app/utils/requestDeduplicator";
import {
  MAX_REQUESTED_ROUND_TRIP_DISTANCE_KM,
  isRequestedRoundTripDistanceTooLong,
} from "@/app/utils/routeCalculations";
import type { RoutePattern } from "@/app/utils/routePatterns";
import { distanceBetweenLonLat, type LonLat } from "@/app/utils/routeQuality";
import {
  parseRouteRequest,
  type RouteRequest,
} from "@/app/utils/routeRequestValidation";
import { saveRouteGenerationRun } from "@/lib/db";
import { getLogger } from "@/lib/logger";
import { describeGenerationError, type ErrorResponse } from "./errorResponse";

const logger = getLogger("api.generateroute");

const WAYPOINT_CACHE_TTL_MS = 30_000;
const MAX_CACHED_ROUTES = 100;
const MIN_REPORTED_START_ADJUSTMENT_METERS = 25;

// Loops are random, so only a double submit may share a result: asking again
// has to give a new route. Routing fixed waypoints always gives the same one.
const loopRequests = new RequestDeduplicator<RouteResponse>(0, 0);
const waypointRequests = new RequestDeduplicator<RouteResponse>(
  WAYPOINT_CACHE_TTL_MS,
  MAX_CACHED_ROUTES,
);

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

function chooseLoopType(pattern: RoutePattern): "roundTrip" | "rectangle" {
  if (pattern === "all") {
    return Math.random() < 0.5 ? "roundTrip" : "rectangle";
  }
  return pattern === "rectangle" ? "rectangle" : "roundTrip";
}

function generateRoute(
  request: RouteRequest,
  routeType: RouteType,
  apiKey: string,
): Promise<RouteResponse> {
  if (request.kind === "waypoints") {
    return generateWaypointRoute(request.waypoints, request.pace, apiKey);
  }

  const [lng, lat] = request.start;
  const generateLoop =
    routeType === "rectangle" ? generateRectangleRoute : generateRoundTripRoute;
  return generateLoop(
    lat,
    lng,
    request.distanceKm * 1000,
    request.pace,
    apiKey,
  );
}

function saveRun(routeType: RouteType, payload: Record<string, unknown>) {
  after(() =>
    saveRouteGenerationRun({ routeType, payload }).catch((error) => {
      logger.warn({ err: error }, "Failed to persist route generation run");
    }),
  );
}

function reportFailure(
  requestBody: unknown,
  statusCode: number,
  errorMessage: string,
) {
  after(() =>
    notifyDiscord({
      event: "route_generation_failed",
      errorMessage,
      statusCode,
      requestBody,
    }),
  );
}

function toJsonResponse({ status, body, headers }: ErrorResponse) {
  return NextResponse.json(body, { status, headers });
}

/** Responds to a request that is rejected before any route is generated. */
function reject(requestBody: unknown, response: ErrorResponse) {
  reportFailure(requestBody, response.status, response.body.error);
  return toJsonResponse(response);
}

function buildSuccessBody(request: RouteRequest, route: RouteResponse) {
  const toLatLng = ([lng, lat]: LonLat): [number, number] => [lat, lng];
  const routeStart = route.coordinates[0];
  const startAdjustmentMeters =
    request.kind === "loop"
      ? distanceBetweenLonLat(request.start, routeStart)
      : 0;

  return {
    success: true,
    route: {
      coordinates: route.coordinates,
      distance: route.distance,
      elevationGain: route.elevationGain,
      waypoints: route.waypoints.map(toLatLng),
      startLocation: toLatLng(routeStart),
      distanceFallback:
        route.generationSummary?.selectedAttempt?.outcome === "fallback",
      startLocationAdjustmentMeters:
        startAdjustmentMeters > MIN_REPORTED_START_ADJUSTMENT_METERS
          ? Math.round(startAdjustmentMeters)
          : 0,
    },
  };
}

export async function POST(httpRequest: NextRequest) {
  const rawBody = await httpRequest.text().catch(() => "");
  let requestBody: unknown;
  try {
    requestBody = JSON.parse(rawBody || "{}");
  } catch {
    return reject(rawBody, {
      status: 400,
      body: { error: "Invalid JSON body" },
    });
  }

  const parsed = parseRouteRequest(requestBody);
  if ("error" in parsed) {
    return reject(requestBody, {
      status: 400,
      body: { errorCode: "invalid_route_request", error: parsed.error },
    });
  }
  const { request } = parsed;

  if (
    request.kind === "loop" &&
    isRequestedRoundTripDistanceTooLong(request.distanceKm)
  ) {
    return reject(requestBody, {
      status: 400,
      body: {
        errorCode: "route_distance_too_long",
        error: `Requested route distance exceeds the maximum supported round-trip distance of ${MAX_REQUESTED_ROUND_TRIP_DISTANCE_KM} km. Please choose a shorter distance.`,
      },
    });
  }

  const apiKey = process.env.ORS_API_KEY;
  if (!apiKey) {
    return reject(requestBody, {
      status: 500,
      body: { error: "ORS API key not configured" },
    });
  }

  const clientIp = getClientIp(httpRequest);
  const routeType =
    request.kind === "waypoints"
      ? "waypoints"
      : chooseLoopType(request.pattern);
  const requests =
    request.kind === "waypoints" ? waypointRequests : loopRequests;

  try {
    // Keyed per client so nobody is rejected by someone else's rate limit.
    const key = JSON.stringify([clientIp, request]);
    const route = await requests.run(key, async () => {
      const decision = await checkRouteGenerationRateLimit(clientIp);
      if (!decision.allowed) throw new RateLimitExceededError(decision);

      const generated = await generateRoute(request, routeType, apiKey);
      saveRun(routeType, {
        status: "success",
        requestBody,
        route: {
          distance: generated.distance,
          elevationGain: generated.elevationGain,
          waypointCount: generated.waypoints.length,
        },
        generationSummary: generated.generationSummary,
      });
      return generated;
    });

    return NextResponse.json(buildSuccessBody(request, route));
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    const response = describeGenerationError(error);
    // Users pick unreachable starting points all the time; not worth an alert.
    const isInvalidStart =
      error instanceof RouteServiceError &&
      error.kind === "invalid-start-location";

    if (isInvalidStart) {
      logger.info("Route generation skipped: invalid start location");
    } else {
      logger.error({ err: error }, "Error generating route");
      reportFailure(requestBody, response.status, errorMessage);
    }

    saveRun(routeType, {
      status: isInvalidStart ? "expected-failure" : "failed",
      ...(isInvalidStart ? { failureCategory: "invalid-start-location" } : {}),
      requestBody,
      errorMessage,
      generationSummary:
        error instanceof RouteGenerationError ? error.summary : undefined,
    });

    return toJsonResponse(response);
  }
}
