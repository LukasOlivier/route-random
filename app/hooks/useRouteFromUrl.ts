"use client";

import { useShallow } from "zustand/react/shallow";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { GeneratedRoute } from "@/types/route";
import { cacheRoute, getCachedRoute } from "../utils/routeCache";
import { isValidRouteId, updateSearchParams } from "../utils/urlParams";
import {
  getLastRouteIdFromStorage,
  useLocationStore,
  useNotificationStore,
} from "../../stores";

export function useRouteFromUrl() {
  const t = useTranslations("SavedRoute");
  const showNotification = useNotificationStore((s) => s.showNotification);
  const { setGeneratedRoute, setRouteId, generatedRoute } = useLocationStore(
    useShallow((state) => ({
      setGeneratedRoute: state.setGeneratedRoute,
      setRouteId: state.setRouteId,
      generatedRoute: state.generatedRoute,
    })),
  );
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const forgetMissingRoute = (missingId: string) => {
      updateSearchParams((params) => params.delete("route"));
      // Keep the visitor's own last route if it was only the link that is dead.
      if (getLastRouteIdFromStorage() === missingId) setRouteId(null);
      showNotification(t("notFound"), { variant: "error", durationMs: 8000 });
    };

    const loadRouteFromUrl = async () => {
      if (generatedRoute) return;

      const params = new URLSearchParams(window.location.search);
      let routeId = params.get("route");

      if (!routeId) {
        routeId = getLastRouteIdFromStorage();
        if (routeId) {
          const storedRouteId = routeId;
          updateSearchParams((params) => params.set("route", storedRouteId));
        }
      }

      if (!routeId) return;

      if (!isValidRouteId(routeId)) {
        forgetMissingRoute(routeId);
        return;
      }

      const showRoute = (id: string, route: GeneratedRoute) => {
        setGeneratedRoute(route);
        setRouteId(id);
        useLocationStore.setState({ isRouteAccepted: true });
      };

      const cachedRoute = getCachedRoute(routeId);
      if (cachedRoute) {
        showRoute(routeId, cachedRoute);
        return;
      }

      setIsLoading(true);

      try {
        const response = await fetch(`/api/routes/${routeId}`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          if (response.status === 404) {
            forgetMissingRoute(routeId);
          } else {
            showNotification(t("loadFailed"), { variant: "error" });
          }
          return;
        }

        const data = await response.json();
        if (controller.signal.aborted) return;

        if (data.success && data.route) {
          const route = {
            coordinates: data.route.coordinates,
            distance: data.route.distance,
            elevationGain: data.route.elevationGain,
          };
          showRoute(routeId, route);
          cacheRoute(routeId, route);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error("Error loading route from URL:", err);
          showNotification(t("loadFailed"), { variant: "error" });
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    void loadRouteFromUrl();
    return () => {
      controller.abort();
      // The aborted request won't clear this, and the next run may not load.
      setIsLoading(false);
    };
  }, [generatedRoute, setGeneratedRoute, setRouteId, showNotification, t]);

  return { isLoading };
}
