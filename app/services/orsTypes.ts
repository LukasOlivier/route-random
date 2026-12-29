import type { LonLat, RouteQualityMetrics } from "../utils/routeQuality";

/** The parts of an ORS GeoJSON directions response that we rely on. */
export interface OrsDirectionsResponse {
  features?: Array<{
    properties?: {
      segments?: Array<{
        distance: number;
        ascent?: number;
      }>;
    };
    geometry?: {
      coordinates?: [number, number, ...number[]][];
    };
  }>;
}

export type OrsProfile = "foot-hiking" | "foot-walking" | "cycling-regular";

export type RouteType = "roundTrip" | "rectangle" | "waypoints";

/** A routed path as returned by ORS. */
export interface RoutedPath {
  coordinates: LonLat[];
  distance: number;
  elevationGain?: number;
}

export interface RouteResponse extends RoutedPath {
  waypoints: LonLat[];
  generationSummary?: RouteGenerationSummary;
}

export interface RouteGenerationAttempt {
  factor: number;
  correctedDistance: number;
  routeDistance?: number;
  distanceDiff?: number;
  toleranceMeters: number;
  nextFactor?: number;
  outcome: "success" | "retry" | "error" | "fallback";
  errorMessage?: string;
  seed?: number;
  quality?: RouteQualityMetrics;
}

export interface RouteGenerationSummary {
  routeType: RouteType;
  targetDistance: number;
  toleranceMeters: number;
  attempts: RouteGenerationAttempt[];
  bestAttempt?: RouteGenerationAttempt;
  selectedAttempt?: RouteGenerationAttempt;
}
