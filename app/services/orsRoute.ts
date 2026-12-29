import {
  distanceBetweenLonLat,
  isValidLonLat,
  type LonLat,
} from "@/app/utils/routeQuality";
import { Pace } from "@/types/route";
import { requestOrsRoute } from "./orsClient";
import { RouteServiceError } from "./orsErrors";
import type { OrsDirectionsResponse, OrsProfile, RoutedPath } from "./orsTypes";

const MAX_START_SNAP_DISTANCE_METERS = 150;

interface ProfileSettings {
  profile: OrsProfile;
  options: object;
}

const FOOT_OPTIONS = {
  avoid_features: ["ferries"],
  profile_params: { weightings: { green: 1, quiet: 1 } },
};

const PROFILE_SETTINGS: Record<Pace, ProfileSettings> = {
  [Pace.WALKING]: { profile: "foot-hiking", options: FOOT_OPTIONS },
  // Unlike hiking, this does not favour rough trails.
  [Pace.RUNNING]: { profile: "foot-walking", options: FOOT_OPTIONS },
  // The green and quiet weightings are only documented for foot profiles.
  [Pace.CYCLING]: {
    profile: "cycling-regular",
    options: { avoid_features: ["ferries", "steps"] },
  },
};

interface RoundTripOptions {
  length: number;
  points: number;
  seed: number;
}

function buildRequestBody(
  coordinates: LonLat[],
  options: object,
  roundTrip?: RoundTripOptions,
) {
  return {
    coordinates,
    preference: "recommended",
    elevation: true,
    options: {
      ...(roundTrip ? { round_trip: roundTrip } : {}),
      ...options,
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
 * given coordinate when `roundTrip` is set, on paths that suit `pace`.
 */
export async function fetchOrsRoute(
  coordinates: LonLat[],
  pace: Pace,
  apiKey: string,
  roundTrip?: RoundTripOptions,
): Promise<RoutedPath> {
  if (!coordinates.every(isValidLonLat)) {
    throw new RouteServiceError(
      "Invalid longitude/latitude coordinate",
      "invalid-request",
    );
  }

  const { profile, options } = PROFILE_SETTINGS[pace];
  const route = parseRoute(
    await requestOrsRoute(
      profile,
      buildRequestBody(coordinates, options, roundTrip),
      apiKey,
    ),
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
