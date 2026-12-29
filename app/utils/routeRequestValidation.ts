import { isValidPace, Pace } from "@/types/route";
import { isValidRoutePattern, type RoutePattern } from "./routePatterns";
import { isValidLonLat, type LonLat } from "./routeQuality";

type RouteStartLocation = [number, number] | { lat: number; lng: number };

export interface RouteGenerationRequestBody {
  startLocation?: RouteStartLocation;
  distance?: number;
  waypoints?: [number, number][];
  regenerate?: boolean;
  pattern?: RoutePattern;
  pace?: Pace;
}

/** A validated request. Coordinates are longitude-first, as ORS expects. */
export type RouteRequest =
  | {
      kind: "loop";
      start: LonLat;
      distanceKm: number;
      pattern: RoutePattern;
      pace: Pace;
    }
  | { kind: "waypoints"; waypoints: LonLat[]; pace: Pace };

/** The parts of a request that may be stored: never where the route is. */
export function withoutLocation(request: RouteRequest) {
  return request.kind === "waypoints"
    ? {
        regenerate: true,
        waypointCount: request.waypoints.length,
        pace: request.pace,
      }
    : {
        distance: request.distanceKm,
        pattern: request.pattern,
        pace: request.pace,
      };
}

export function isValidStartLocation(
  value: unknown,
): value is RouteStartLocation {
  if (Array.isArray(value)) {
    return value.length === 2 && isValidLonLat([value[1], value[0]]);
  }
  if (typeof value !== "object" || value === null) return false;

  const { lat, lng } = value as { lat?: unknown; lng?: unknown };
  return isValidLonLat([lng, lat]);
}

export function getRouteRequestValidationError(
  body: RouteGenerationRequestBody,
): string | undefined {
  if (body.regenerate !== undefined && typeof body.regenerate !== "boolean") {
    return "Invalid regenerate flag";
  }

  if (body.pattern !== undefined && !isValidRoutePattern(body.pattern)) {
    return "Invalid route pattern";
  }

  if (body.pace !== undefined && !isValidPace(body.pace)) {
    return "Invalid pace";
  }

  if (body.regenerate) {
    if (
      !Array.isArray(body.waypoints) ||
      body.waypoints.length < 2 ||
      body.waypoints.length > 50 ||
      body.waypoints.some((waypoint) => !isValidLonLat(waypoint))
    ) {
      return "Between 2 and 50 valid longitude/latitude waypoints are required";
    }

    return;
  }

  if (!isValidStartLocation(body.startLocation)) {
    return "A valid starting location is required";
  }

  if (
    typeof body.distance !== "number" ||
    !Number.isFinite(body.distance) ||
    body.distance <= 0
  ) {
    return "A valid route distance is required";
  }
}

export function parseRouteRequest(
  value: unknown,
): { request: RouteRequest } | { error: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { error: "Request body must be a JSON object" };
  }

  const body = value as RouteGenerationRequestBody;
  const error = getRouteRequestValidationError(body);
  if (error) return { error };

  const pace = body.pace ?? Pace.WALKING;
  if (body.regenerate) {
    return { request: { kind: "waypoints", waypoints: body.waypoints!, pace } };
  }

  const start = body.startLocation!;
  return {
    request: {
      kind: "loop",
      start: Array.isArray(start)
        ? [start[1], start[0]]
        : [start.lng, start.lat],
      distanceKm: body.distance!,
      pattern: body.pattern ?? "all",
      pace,
    },
  };
}
