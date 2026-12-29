import { distanceBetweenLonLat, type LonLat } from "./routeQuality";

const ROUTE_PATTERN_VALUES = ["circle", "rectangle", "all"] as const;

export type RoutePattern = (typeof ROUTE_PATTERN_VALUES)[number];

export function isValidRoutePattern(value: unknown): value is RoutePattern {
  return ROUTE_PATTERN_VALUES.includes(value as RoutePattern);
}

const METERS_PER_DEGREE_LATITUDE = 111_320;

/** Unit vectors [east, north], ordered clockwise. */
const CARDINAL_DIRECTIONS = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const;

type Direction = (typeof CARDINAL_DIRECTIONS)[number];

function move(
  [longitude, latitude]: LonLat,
  [east, north]: Direction,
  meters: number,
): LonLat {
  const metersPerDegreeLongitude = Math.max(
    1,
    Math.cos((latitude * Math.PI) / 180) * METERS_PER_DEGREE_LATITUDE,
  );
  const movedLongitude = longitude + (east * meters) / metersPerDegreeLongitude;

  return [
    // Stay within [-180, 180] when crossing the antimeridian.
    movedLongitude > 180
      ? movedLongitude - 360
      : movedLongitude < -180
        ? movedLongitude + 360
        : movedLongitude,
    latitude + (north * meters) / METERS_PER_DEGREE_LATITUDE,
  ];
}

/**
 * Builds a 2:1 rectangle with the given perimeter, starting at one corner. Each
 * of the four headings (0 = north, then clockwise) covers a different quadrant
 * around the start. The long sides get a midpoint so the router follows them
 * more closely.
 */
export function buildRectangleWaypoints(
  startLat: number,
  startLng: number,
  perimeterMeters: number,
  heading: number,
): LonLat[] {
  const longSide = perimeterMeters / 3;
  const shortSide = perimeterMeters / 6;
  const out = CARDINAL_DIRECTIONS[heading % 4];
  const right = CARDINAL_DIRECTIONS[(heading + 1) % 4];
  const back = CARDINAL_DIRECTIONS[(heading + 2) % 4];

  const start: LonLat = [startLng, startLat];
  const firstCorner = move(start, out, longSide);
  const secondCorner = move(firstCorner, right, shortSide);

  return [
    start,
    move(start, out, longSide / 2),
    firstCorner,
    secondCorner,
    move(secondCorner, back, longSide / 2),
    move(secondCorner, back, longSide),
    start,
  ];
}

/**
 * Picks up to `count` points spread evenly by distance along a path, plus both
 * endpoints. Points are not evenly spaced in the path itself: bends have many
 * more of them than straights.
 */
export function pickEvenlySpacedWaypoints(
  path: LonLat[],
  count: number,
): LonLat[] {
  const distances = [0];
  for (let index = 1; index < path.length; index += 1) {
    distances.push(
      distances[index - 1] +
        distanceBetweenLonLat(path[index - 1], path[index]),
    );
  }

  const lastIndex = path.length - 1;
  const spacing = distances[lastIndex] / (count + 1);
  const waypoints = [path[0]];

  for (let index = 1; index < lastIndex; index += 1) {
    if (
      waypoints.length <= count &&
      distances[index] >= waypoints.length * spacing
    ) {
      waypoints.push(path[index]);
    }
  }

  return [...waypoints, path[lastIndex]];
}
