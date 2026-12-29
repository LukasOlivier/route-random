import { Pace } from "@/types/route";

const PACE_SPEEDS: Record<Pace, number> = {
  [Pace.WALKING]: 5,
  [Pace.RUNNING]: 10,
  [Pace.CYCLING]: 15,
};

/** Longest route ORS will generate in a single request. */
export const ORS_MAX_ROUTE_LENGTH_METERS = 100_000;

/** Round trips come back longer than requested, so we ask for less up front. */
export const ROUND_TRIP_INITIAL_FACTOR = 0.82;

/** Whole kilometers, so the limit shown to users is the limit we enforce. */
export const MAX_REQUESTED_ROUND_TRIP_DISTANCE_KM = Math.floor(
  ORS_MAX_ROUTE_LENGTH_METERS / ROUND_TRIP_INITIAL_FACTOR / 1000,
);

export function calculateDistanceFromTime(
  timeMinutes: number,
  pace: Pace,
): number {
  const speedKmh = PACE_SPEEDS[pace] ?? 5;
  return (speedKmh * timeMinutes) / 60;
}

export function isRequestedRoundTripDistanceTooLong(
  distanceKm: number,
): boolean {
  return distanceKm > MAX_REQUESTED_ROUND_TRIP_DISTANCE_KM;
}
