import { getLogger } from "@/lib/logger";
import type { Pace } from "@/types/route";
import {
  ORS_MAX_ROUTE_LENGTH_METERS,
  ROUND_TRIP_INITIAL_FACTOR,
} from "@/app/utils/routeCalculations";
import {
  buildRectangleWaypoints,
  pickEvenlySpacedWaypoints,
} from "@/app/utils/routePatterns";
import {
  assessRouteQuality,
  getRouteDistanceTolerance,
  type LonLat,
} from "@/app/utils/routeQuality";
import { RouteServiceError } from "./orsErrors";
import { fetchOrsRoute } from "./orsRoute";
import type {
  RouteGenerationAttempt,
  RouteGenerationSummary,
  RouteResponse,
  RouteType,
} from "./orsTypes";

const logger = getLogger("orsService");

const MIN_FACTOR = 0.4;
const MAX_FACTOR = 1;
const RECTANGLE_INITIAL_FACTOR = 0.68;
const ROUND_TRIP_MAX_ATTEMPTS = 5;
const RECTANGLE_MAX_ATTEMPTS = 6;
const ROUND_TRIP_POINTS = 6;
const ROUND_TRIP_WAYPOINTS = 5;
const MAX_SEED = 100_000;
/**
 * A loop this much longer than the target takes a big detour, usually because a
 * point ended up across water. Rescaling it makes its length jump around instead
 * of converging, so another shape is a better bet.
 */
const MAX_DETOUR_RATIO = 1.4;

export class RouteGenerationError extends Error {
  constructor(
    message: string,
    public readonly summary: RouteGenerationSummary,
  ) {
    super(message);
    this.name = "RouteGenerationError";
  }
}

interface LoopStrategy {
  routeType: RouteType;
  initialFactor: number;
  maxAttempts: number;
  /**
   * Requests one candidate loop of roughly `length` meters. `shape` increases
   * whenever the previous shape turned out to be unusable; the same `shape` has
   * to give the same loop at a different size.
   */
  requestCandidate: (
    length: number,
    shape: number,
  ) => Promise<{ route: RouteResponse; seed?: number }>;
}

interface Candidate {
  route: RouteResponse;
  attempt: RouteGenerationAttempt;
  distanceDiff: number;
}

/**
 * Requests candidate loops until one has a good shape and is close enough to the
 * target distance. Routed distance never matches the requested length, so a loop
 * that is only somewhat off is requested again at a corrected size. A bad shape or
 * a big detour is replaced by a different loop.
 *
 * If no candidate is within tolerance, the closest well-shaped one is returned.
 */
async function generateLoop(
  { routeType, initialFactor, maxAttempts, requestCandidate }: LoopStrategy,
  targetDistance: number,
): Promise<RouteResponse> {
  const toleranceMeters = getRouteDistanceTolerance(targetDistance);
  const attempts: RouteGenerationAttempt[] = [];
  let closest: Candidate | undefined;
  let closestUsable: Candidate | undefined;
  let factor = initialFactor;
  let shape = 0;

  const summarize = (
    selectedAttempt?: RouteGenerationAttempt,
  ): RouteGenerationSummary => ({
    routeType,
    targetDistance,
    toleranceMeters,
    attempts,
    bestAttempt: closest?.attempt,
    selectedAttempt,
  });

  while (attempts.length < maxAttempts) {
    const attempt: RouteGenerationAttempt = {
      factor,
      correctedDistance: Math.round(
        Math.min(targetDistance * factor, ORS_MAX_ROUTE_LENGTH_METERS),
      ),
      toleranceMeters,
      outcome: "error",
    };
    attempts.push(attempt);

    let result: Awaited<ReturnType<typeof requestCandidate>>;
    try {
      result = await requestCandidate(attempt.correctedDistance, shape);
    } catch (error) {
      if (!(error instanceof RouteServiceError)) throw error;

      attempt.errorMessage = error.message;
      logger.warn({ routeType, factor, error: error.message }, "Loop failed");
      if (error.kind === "no-route") {
        shape += 1;
        continue;
      }
      // Retrying cannot help, but do not discard a route we already have.
      if (closestUsable) break;
      throw error;
    }

    const { route, seed } = result;
    const distanceDiff = Math.abs(route.distance - targetDistance);
    const quality = assessRouteQuality(route.coordinates);
    const isWithinTolerance = distanceDiff <= toleranceMeters;
    const candidate: Candidate = { route, attempt, distanceDiff };

    Object.assign(attempt, {
      routeDistance: route.distance,
      distanceDiff,
      quality: quality.metrics,
      ...(seed === undefined ? {} : { seed }),
    });

    if (!closest || distanceDiff < closest.distanceDiff) closest = candidate;

    if (!quality.reason) {
      if (isWithinTolerance) {
        attempt.outcome = "success";
        logger.info(
          { routeType, targetDistance, distance: route.distance, factor },
          "Loop generated",
        );
        return { ...route, generationSummary: summarize(attempt) };
      }
      if (!closestUsable || distanceDiff < closestUsable.distanceDiff) {
        closestUsable = candidate;
      }
    }

    attempt.outcome = "retry";
    attempt.errorMessage =
      quality.reason ?? "Route is outside the requested distance range";

    const needsNewShape =
      quality.reason !== undefined ||
      route.distance > targetDistance * MAX_DETOUR_RATIO;
    // One bad shape says nothing about the next one. If it keeps happening, the
    // area itself is probably indirect and correcting the size does help.
    factor =
      needsNewShape && shape === 0
        ? initialFactor
        : Math.min(
            MAX_FACTOR,
            Math.max(MIN_FACTOR, factor * (targetDistance / route.distance)),
          );
    if (needsNewShape) shape += 1;
    attempt.nextFactor = factor;
  }

  if (closestUsable) {
    const { route, attempt } = closestUsable;
    attempt.outcome = "fallback";
    logger.warn(
      { routeType, targetDistance, distance: route.distance, toleranceMeters },
      "Returning closest loop outside the distance tolerance",
    );
    return { ...route, generationSummary: summarize(attempt) };
  }

  const summary = summarize();
  logger.error(summary, "No usable loop found after all attempts");
  throw new RouteGenerationError("No route found", summary);
}

/** Generates a loop using the ORS round-trip algorithm. */
export function generateRoundTripRoute(
  startLat: number,
  startLng: number,
  targetDistance: number,
  pace: Pace,
  apiKey: string,
): Promise<RouteResponse> {
  const initialSeed = Math.floor(Math.random() * MAX_SEED);
  return generateLoop(
    {
      routeType: "roundTrip",
      initialFactor: ROUND_TRIP_INITIAL_FACTOR,
      maxAttempts: ROUND_TRIP_MAX_ATTEMPTS,
      requestCandidate: async (length, shape) => {
        const seed = initialSeed + shape;
        const path = await fetchOrsRoute([[startLng, startLat]], pace, apiKey, {
          length,
          points: ROUND_TRIP_POINTS,
          seed,
        });
        const waypoints = pickEvenlySpacedWaypoints(
          path.coordinates,
          ROUND_TRIP_WAYPOINTS,
        );
        return { route: { ...path, waypoints }, seed };
      },
    },
    targetDistance,
  );
}

/**
 * Generates a loop through the corners of a rectangle. Starts in a random
 * direction and turns to the next one if there is no usable route that way, so
 * starts next to water or a border still find their way inland.
 */
export function generateRectangleRoute(
  startLat: number,
  startLng: number,
  targetDistance: number,
  pace: Pace,
  apiKey: string,
): Promise<RouteResponse> {
  const initialHeading = Math.floor(Math.random() * 4);
  return generateLoop(
    {
      routeType: "rectangle",
      initialFactor: RECTANGLE_INITIAL_FACTOR,
      maxAttempts: RECTANGLE_MAX_ATTEMPTS,
      requestCandidate: async (length, shape) => ({
        route: await routeThroughWaypoints(
          buildRectangleWaypoints(
            startLat,
            startLng,
            length,
            initialHeading + shape,
          ),
          pace,
          apiKey,
        ),
      }),
    },
    targetDistance,
  );
}

/** Re-routes a loop through waypoints the user has moved. */
export async function generateWaypointRoute(
  waypoints: LonLat[],
  pace: Pace,
  apiKey: string,
): Promise<RouteResponse> {
  const route = await routeThroughWaypoints(waypoints, pace, apiKey);
  const { reason } = assessRouteQuality(route.coordinates);
  if (reason) throw new RouteServiceError(reason, "no-route");
  return route;
}

async function routeThroughWaypoints(
  waypoints: LonLat[],
  pace: Pace,
  apiKey: string,
): Promise<RouteResponse> {
  const path = await fetchOrsRoute(waypoints, pace, apiKey);
  return {
    ...path,
    // Use the endpoints ORS snapped to the path network.
    waypoints: [
      path.coordinates[0],
      ...waypoints.slice(1, -1),
      path.coordinates[path.coordinates.length - 1],
    ],
  };
}
