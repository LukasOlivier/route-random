import type { GeneratedRoute } from "@/types/route";
import type { RouteGenerationRequestBody } from "../utils/routeRequestValidation";

const ROUTE_ERROR_KINDS = [
  "serviceUnavailable",
  "rateLimited",
  "tooManyRequests",
  "noRouteFound",
  "distanceTooLong",
  "generic",
] as const;

export type RouteErrorKind = (typeof ROUTE_ERROR_KINDS)[number];

const ERROR_KIND_BY_CODE = new Map<unknown, RouteErrorKind>([
  ["client_rate_limited", "tooManyRequests"],
  ["route_distance_too_long", "distanceTooLong"],
  ["route_not_found", "noRouteFound"],
  ["invalid_start_location", "noRouteFound"],
]);

/** Errors from `requestGeneratedRoute` carry their kind as the message. */
export function sanitizeRouteErrorKind(error: unknown): RouteErrorKind {
  const message = error instanceof Error ? error.message : undefined;
  return ROUTE_ERROR_KINDS.find((kind) => kind === message) ?? "generic";
}

async function getResponseErrorKind(
  response: Response,
): Promise<RouteErrorKind> {
  if (response.status >= 500) return "serviceUnavailable";

  const body = await response.json().catch(() => undefined);
  return (
    ERROR_KIND_BY_CODE.get(body?.errorCode) ??
    (response.status === 429 ? "rateLimited" : "generic")
  );
}

export interface GeneratedRouteResult {
  success: boolean;
  route?: GeneratedRoute & {
    startLocation?: [number, number];
    startLocationAdjustmentMeters?: number;
    distanceFallback?: boolean;
  };
}

export async function requestGeneratedRoute(
  body: RouteGenerationRequestBody,
): Promise<GeneratedRouteResult> {
  const response = await fetch("/api/generateroute", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await getResponseErrorKind(response));
  const result: GeneratedRouteResult = await response.json();
  if (!result.success || !result.route) throw new Error("generic");
  return result;
}
