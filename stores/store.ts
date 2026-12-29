import { create } from "zustand";
import { LatLngExpression, LatLngTuple } from "leaflet";

import { Mode, Pace, type GeneratedRoute } from "@/types/route";
import { cacheRoute, clearCachedRoute } from "@/app/utils/routeCache";
import {
  updateSearchParams,
  syncStartLocationToParams,
} from "@/app/utils/urlParams";

type LocationStore = {
  startLocation: LatLngExpression | LatLngTuple | null;
  isStartLocationFromStorage: boolean;
  userLocation: LatLngTuple | null;
  /** Live GPS position, only while tracking. */
  trackedLocation: LatLngTuple | null;
  generatedRoute: GeneratedRoute | null;
  routeId: string | null;
  isRouteAccepted: boolean;
  isSavingRoute: boolean;
  /** Increases with every new loop, but not when a loop is adjusted. */
  loopCount: number;
  isTrackingLocation: boolean;
  /** Whether the map moves along with the tracked position. */
  isFollowingLocation: boolean;
  setStartLocation: (location: LatLngExpression | LatLngTuple | null) => void;
  setUserLocation: (location: LatLngTuple | null) => void;
  setTrackedLocation: (location: LatLngTuple) => void;
  setGeneratedRoute: (route: GeneratedRoute | null) => void;
  showNewLoop: (route: GeneratedRoute) => void;
  setRouteId: (id: string | null) => void;
  updateWaypoint: (index: number, newPosition: [number, number]) => void;
  resetRoute: () => void;
  /** Saves the route. Resolves to false if that failed. */
  acceptRoute: () => Promise<boolean>;
  setLocationTracking: (isTracking: boolean) => void;
  setFollowingLocation: (isFollowing: boolean) => void;
  initializeFromStorage: () => void;
};

const START_LOCATION_STORAGE_KEY = "startLocation";
const LAST_ROUTE_ID_STORAGE_KEY = "lastRouteId";

function persistStartLocationToStorage(
  startLocation: LatLngExpression | LatLngTuple | null,
) {
  if (typeof window === "undefined") return;

  try {
    if (startLocation && Array.isArray(startLocation)) {
      localStorage.setItem(
        START_LOCATION_STORAGE_KEY,
        JSON.stringify({
          lat: startLocation[0],
          lng: startLocation[1],
        }),
      );
      return;
    }

    localStorage.removeItem(START_LOCATION_STORAGE_KEY);
  } catch {
    // Ignore storage failures and keep the app usable.
  }
}

function readStartLocationFromStorage(): LatLngTuple | null {
  if (typeof window === "undefined") return null;

  try {
    const stored = localStorage.getItem(START_LOCATION_STORAGE_KEY);
    if (!stored) return null;

    const parsed = JSON.parse(stored) as { lat?: unknown; lng?: unknown };
    const lat = Number(parsed.lat);
    const lng = Number(parsed.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      localStorage.removeItem(START_LOCATION_STORAGE_KEY);
      return null;
    }

    return [lat, lng] as LatLngTuple;
  } catch {
    return null;
  }
}

function persistRouteIdToStorage(routeId: string | null) {
  if (typeof window === "undefined") return;

  try {
    if (routeId) {
      localStorage.setItem(LAST_ROUTE_ID_STORAGE_KEY, routeId);
    } else {
      localStorage.removeItem(LAST_ROUTE_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures and keep the app usable.
  }
}

export function getLastRouteIdFromStorage() {
  if (typeof window === "undefined") return null;

  try {
    return localStorage.getItem(LAST_ROUTE_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}

export const useLocationStore = create<LocationStore>((set, get) => ({
  startLocation: null,
  isStartLocationFromStorage: false,
  userLocation: null,
  trackedLocation: null,
  generatedRoute: null,
  routeId: null,
  isRouteAccepted: false,
  isSavingRoute: false,
  loopCount: 0,
  isTrackingLocation: false,
  isFollowingLocation: false,
  setStartLocation: (startLocation) => {
    set({ startLocation, isStartLocationFromStorage: false });
    if (Array.isArray(startLocation)) {
      syncStartLocationToParams(startLocation);
    }
    persistStartLocationToStorage(startLocation);
  },
  setUserLocation: (userLocation) => {
    set({
      userLocation,
      startLocation: userLocation,
      isStartLocationFromStorage: false,
    });

    persistStartLocationToStorage(userLocation);
  },
  setTrackedLocation: (trackedLocation) => set({ trackedLocation }),
  setGeneratedRoute: (generatedRoute) => set({ generatedRoute }),
  showNewLoop: (generatedRoute) =>
    set((state) => ({ generatedRoute, loopCount: state.loopCount + 1 })),
  setRouteId: (routeId) => {
    set({ routeId });
    persistRouteIdToStorage(routeId);
  },
  resetRoute: () => {
    updateSearchParams((params) => params.delete("route"));
    set({ generatedRoute: null, routeId: null, isRouteAccepted: false });
    persistRouteIdToStorage(null);
    clearCachedRoute();
  },
  acceptRoute: async () => {
    const { generatedRoute, isSavingRoute, isRouteAccepted } = get();

    if (!generatedRoute || isSavingRoute || isRouteAccepted) return true;
    set({ isSavingRoute: true });

    try {
      const routeToSave = {
        coordinates: generatedRoute.coordinates,
        distance: generatedRoute.distance,
        elevationGain: generatedRoute.elevationGain,
      };
      const response = await fetch("/api/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(routeToSave),
      });
      if (!response.ok) {
        throw new Error(`Failed to save route: ${response.status}`);
      }

      const data = (await response.json()) as { id?: unknown };
      if (typeof data.id !== "string" || data.id.length === 0) {
        throw new Error("Route save response did not include an ID");
      }

      set({ routeId: data.id, isRouteAccepted: true });
      persistRouteIdToStorage(data.id);
      cacheRoute(data.id, routeToSave);
      updateSearchParams((params) => params.set("route", data.id as string));
      return true;
    } catch (error) {
      console.error("Failed to save route to database:", error);
      return false;
    } finally {
      set({ isSavingRoute: false });
    }
  },
  setLocationTracking: (isTrackingLocation) =>
    set({
      isTrackingLocation,
      isFollowingLocation: isTrackingLocation,
      trackedLocation: null,
    }),
  setFollowingLocation: (isFollowingLocation) => set({ isFollowingLocation }),
  initializeFromStorage: () => {
    if (typeof window === "undefined") return;
    const storedLocation = readStartLocationFromStorage();
    if (storedLocation) {
      set({
        startLocation: storedLocation,
        isStartLocationFromStorage: true,
      });
      syncStartLocationToParams(storedLocation);
    }
  },
  updateWaypoint: (index, newPosition) => {
    set((state) => {
      if (!state.generatedRoute?.waypoints) return state;

      const updatedWaypoints = [...state.generatedRoute.waypoints];
      updatedWaypoints[index] = newPosition;

      return {
        generatedRoute: {
          ...state.generatedRoute,
          waypoints: updatedWaypoints,
        },
      };
    });
  },
}));

export { Mode, Pace };
export type { GeneratedRoute };
