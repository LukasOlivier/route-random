import {
  distanceBetweenLonLat,
  isValidLonLat,
  type LonLat,
} from "@/app/utils/routeQuality";
import { requestOrsRoute } from "./orsClient";
import { RouteServiceError } from "./orsErrors";
import type { OrsDirectionsResponse, RoutedPath } from "./orsTypes";

const MAX_START_SNAP_DISTANCE_METERS = 150;

interface RoundTripOptions {
  length: number;
  points: number;
  seed: number;
}

function buildRequestBody(coordinates: LonLat[], roundTrip?: RoundTripOptions) {
  return {
    coordinates,
    preference: "recommended",
    elevation: true,
    options: {
      ...(roundTrip ? { round_trip: roundTrip } : {}),
      avoid_features: ["ferries"],
      profile_params: { weightings: { green: 1, quiet: 1 } },
    },
  };
}

function parseRoute(data: OrsDirectionsResponse): RoutedPath {
  const feature = data.features?.[0];
  if (!feature) {
    throw new RouteServiceError("No route found", "no-route");
  }

  const rawCoordinates = feature.geometry?.coordinates;
  // ORS appends elevation as a third value; everything downstream is 2D.
  const coordinates = Array.isArray(rawCoordinates)
    ? rawCoordinates.map((point): LonLat => [point?.[0], point?.[1]])
    : [];
  if (coordinates.length < 2 || !coordinates.every(isValidLonLat)) {
    throw new RouteServiceError(
      "ORS response did not contain valid route geometry",
      "no-route",
    );
  }

  const segments = feature.properties?.segments ?? [];
  const distance = segments.reduce((sum, { distance }) => sum + distance, 0);
  if (!Number.isFinite(distance) || distance <= 0) {
    throw new RouteServiceError(
      "ORS response did not contain a valid route distance",
      "no-route",
    );
  }

  const hasElevation = segments.some(({ ascent }) => ascent !== undefined);
  return {
    coordinates,
    distance,
    ...(hasElevation
      ? {
          elevationGain: Math.round(
            segments.reduce((sum, { ascent }) => sum + (ascent ?? 0), 0),
          ),
        }
      : {}),
  };
}

/**
 * Requests a route through `coordinates`, or a generated loop around the single
 * given coordinate when `roundTrip` is set.
 */
export async function fetchOrsRoute(
  coordinates: LonLat[],
  apiKey: string,
  roundTrip?: RoundTripOptions,
): Promise<RoutedPath> {
  if (!coordinates.every(isValidLonLat)) {
    throw new RouteServiceError(
      "Invalid longitude/latitude coordinate",
      "invalid-request",
    );
  }

  const route = parseRoute(
    await requestOrsRoute(buildRequestBody(coordinates, roundTrip), apiKey),
  );

  if (
    distanceBetweenLonLat(coordinates[0], route.coordinates[0]) >
    MAX_START_SNAP_DISTANCE_METERS
  ) {
    throw new RouteServiceError(
      "The route start is too far from the requested starting point",
      "invalid-start-location",
    );
  }

  return route;
}
