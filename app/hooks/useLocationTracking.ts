"use client";

import { useEffect } from "react";
import { useLocationStore } from "../../stores";
import { useGeolocation } from "./useGeolocation";

/**
 * Watches the position and keeps the screen on while tracking is enabled. Lives
 * outside the tracking button, which is not always on screen.
 */
export function useLocationTracking() {
  const isTracking = useLocationStore((s) => s.isTrackingLocation);
  const setTrackedLocation = useLocationStore((s) => s.setTrackedLocation);
  const setLocationTracking = useLocationStore((s) => s.setLocationTracking);
  const { startWatching, stopWatching } = useGeolocation();

  useEffect(() => {
    if (!isTracking) return;
    startWatching(setTrackedLocation, () => setLocationTracking(false));
    return stopWatching;
  }, [
    isTracking,
    setLocationTracking,
    setTrackedLocation,
    startWatching,
    stopWatching,
  ]);

  useEffect(() => {
    if (!isTracking || !("wakeLock" in navigator)) return;

    let isDone = false;
    let wakeLock: WakeLockSentinel | undefined;

    const keepScreenOn = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (isDone) void lock.release();
        else wakeLock = lock;
      } catch {
        // Refused, for example in battery saver mode. Tracking still works.
      }
    };

    void keepScreenOn();
    // The browser drops the lock whenever the page is hidden.
    document.addEventListener("visibilitychange", keepScreenOn);
    return () => {
      isDone = true;
      document.removeEventListener("visibilitychange", keepScreenOn);
      void wakeLock?.release();
    };
  }, [isTracking]);
}
