import { getLogger } from "@/lib/logger";
import { CircuitBreaker } from "../utils/circuitBreaker";
import {
  classifyOrsError,
  isTransientOrsStatus,
  RouteServiceError,
} from "./orsErrors";
import type { OrsDirectionsResponse, OrsProfile } from "./orsTypes";

const logger = getLogger("orsClient");

const ORS_DIRECTIONS_URL =
  "https://api.heigit.org/openrouteservice/v2/directions";
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 300;
const RETRY_JITTER_MS = 200;
const CIRCUIT_BREAKER_THRESHOLD = 3;
const CIRCUIT_BREAKER_COOLDOWN_MS = 15_000;
const circuitBreaker = new CircuitBreaker(
  CIRCUIT_BREAKER_THRESHOLD,
  CIRCUIT_BREAKER_COOLDOWN_MS,
);

function waitBeforeRetry(): Promise<void> {
  const delay = RETRY_DELAY_MS + Math.floor(Math.random() * RETRY_JITTER_MS);
  return new Promise((resolve) => setTimeout(resolve, delay));
}

async function sendRequest(
  profile: OrsProfile,
  requestBody: object,
  apiKey: string,
): Promise<OrsDirectionsResponse> {
  const response = await fetch(`${ORS_DIRECTIONS_URL}/${profile}/geojson`, {
    method: "POST",
    headers: {
      Accept: "application/geo+json, application/json",
      Authorization: apiKey,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw classifyOrsError(
      response.status,
      (await response.text()).slice(0, 2_000),
      response.headers.get("Retry-After"),
    );
  }

  return response.json();
}

/** Network failures, timeouts and gateway errors are worth one more try. */
function isTransientFailure(error: unknown): boolean {
  if (!(error instanceof RouteServiceError)) return true;
  return error.status !== undefined && isTransientOrsStatus(error.status);
}

export async function requestOrsRoute(
  profile: OrsProfile,
  requestBody: object,
  apiKey: string,
): Promise<OrsDirectionsResponse> {
  if (!circuitBreaker.canRequest()) {
    throw new RouteServiceError(
      "ORS circuit breaker is temporarily open",
      "unavailable",
    );
  }

  for (let attempt = 1; ; attempt += 1) {
    try {
      const data = await sendRequest(profile, requestBody, apiKey);
      circuitBreaker.recordSuccess();
      return data;
    } catch (error) {
      if (!isTransientFailure(error)) throw error;

      const message = error instanceof Error ? error.message : String(error);
      if (attempt < MAX_ATTEMPTS) {
        logger.warn({ error: message }, "Retrying transient ORS failure");
        await waitBeforeRetry();
        continue;
      }

      circuitBreaker.recordFailure();
      throw error instanceof RouteServiceError
        ? error
        : new RouteServiceError(message, "unavailable");
    }
  }
}
