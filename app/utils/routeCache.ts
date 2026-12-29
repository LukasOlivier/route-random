import type { GeneratedRoute } from "@/types/route";

const STORAGE_KEY = "lastRoute";

type SavedRoute = Pick<
  GeneratedRoute,
  "coordinates" | "distance" | "elevationGain"
>;

/** Keeps the open route on the device, so it still loads without a connection. */
export function cacheRoute(id: string, route: SavedRoute) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id, route }));
  } catch {
    // Storage is full or blocked: do not leave a different route behind.
    clearCachedRoute();
  }
}

/** Saved routes never change, so a copy with the right ID is always current. */
export function getCachedRoute(id: string): SavedRoute | null {
  try {
    const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (cached?.id !== id) return null;

    const { coordinates, distance } = cached.route;
    return Array.isArray(coordinates) &&
      coordinates.length > 1 &&
      typeof distance === "number"
      ? cached.route
      : null;
  } catch {
    return null;
  }
}

export function clearCachedRoute() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures and keep the app usable.
  }
}
