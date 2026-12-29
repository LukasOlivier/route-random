type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Error messages can quote coordinates, or part of the original request. None of
 * the decimals in them are worth keeping, so all of them go.
 */
function redactDecimals(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(/-?\d+\.\d[\dE+-]*/gi, "[number]");
  }
  if (Array.isArray(value)) return value.map(redactDecimals);
  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, redactDecimals(item)]),
    );
  }
  return value;
}

/** Keeps known harmless fields only, as old runs can hold any request body. */
function stripRequestBody(body: unknown): JsonObject {
  if (!isObject(body)) return {};

  const { distance, pattern, pace, regenerate, waypoints } = body;
  const waypointCount = Array.isArray(waypoints)
    ? waypoints.length
    : body.waypointCount;

  return {
    ...(typeof distance === "number" ? { distance } : {}),
    ...(["circle", "rectangle", "all"].includes(pattern as string)
      ? { pattern }
      : {}),
    ...(["walking", "running", "cycling"].includes(pace as string)
      ? { pace }
      : {}),
    ...(typeof regenerate === "boolean" ? { regenerate } : {}),
    ...(typeof waypointCount === "number" ? { waypointCount } : {}),
  };
}

/** Removes every location from a stored run. Stripping twice changes nothing. */
export function stripRunLocations(payload: unknown): JsonObject {
  if (!isObject(payload)) return {};

  const { status, failureCategory, errorMessage, route, generationSummary } =
    payload;
  const kept = { status, failureCategory, errorMessage, generationSummary };

  return {
    ...(redactDecimals(
      Object.fromEntries(
        Object.entries(kept).filter(([, value]) => value !== undefined),
      ),
    ) as JsonObject),
    ...("requestBody" in payload
      ? { requestBody: stripRequestBody(payload.requestBody) }
      : {}),
    ...(isObject(route)
      ? {
          route: Object.fromEntries(
            ["distance", "elevationGain", "waypointCount"]
              .filter((key) => typeof route[key] === "number")
              .map((key) => [key, route[key]]),
          ),
        }
      : {}),
  };
}
