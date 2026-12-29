import { NextRequest, NextResponse } from "next/server";
import { saveRoute } from "@/lib/db";
import { getLogger } from "@/lib/logger";

const logger = getLogger("api.routes");

const MAX_SAVED_ROUTE_COORDINATES = 100_000;
const MAX_ELEVATION_GAIN_METERS = 100_000;

function isValidElevationGain(value: unknown): value is number {
  return (
    typeof value === "number" &&
    value >= 0 &&
    value <= MAX_ELEVATION_GAIN_METERS
  );
}

function isValidRoutePayload(value: unknown): value is {
  coordinates: [number, number, ...number[]][];
  distance: number;
  elevationGain?: unknown;
} {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const { coordinates, distance } = value as {
    coordinates?: unknown;
    distance?: unknown;
  };

  return (
    typeof distance === "number" &&
    Number.isFinite(distance) &&
    distance > 0 &&
    Array.isArray(coordinates) &&
    coordinates.length > 0 &&
    coordinates.length <= MAX_SAVED_ROUTE_COORDINATES &&
    coordinates.every(
      (coordinate) =>
        Array.isArray(coordinate) &&
        coordinate.length >= 2 &&
        typeof coordinate[0] === "number" &&
        Number.isFinite(coordinate[0]) &&
        typeof coordinate[1] === "number" &&
        Number.isFinite(coordinate[1]) &&
        coordinate[0] >= -180 &&
        coordinate[0] <= 180 &&
        coordinate[1] >= -90 &&
        coordinate[1] <= 90,
    )
  );
}

function toTwoDimensionalCoordinates(
  coordinates: [number, number, ...number[]][],
): [number, number][] {
  return coordinates.map(([longitude, latitude]) => [longitude, latitude]);
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();

    if (!isValidRoutePayload(body)) {
      logger.warn({ hasBody: !!body }, "Missing required fields");
      return NextResponse.json(
        { error: "coordinates and distance are required" },
        { status: 400 },
      );
    }

    const { coordinates, distance, elevationGain } = body;
    const savedCoordinates = toTwoDimensionalCoordinates(coordinates);

    logger.info(
      { distance, coordinatesLength: savedCoordinates.length },
      "Saving route",
    );

    const id = await saveRoute({
      coordinates: savedCoordinates,
      distance,
      elevationGain: isValidElevationGain(elevationGain)
        ? elevationGain
        : undefined,
    });

    logger.info({ id, distance }, "Route saved successfully");

    return NextResponse.json({ success: true, id });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";

    logger.error({ error: errorMessage }, "Error saving route");

    return NextResponse.json(
      { error: "Failed to save route" },
      { status: 500 },
    );
  }
}
