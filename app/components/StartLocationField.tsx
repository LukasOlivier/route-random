"use client";

import { useState } from "react";
import { Locate, LocateOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLocationStore, useRouteFormStore } from "../../stores";
import { useGeolocation } from "../hooks/useGeolocation";
import LocationSearch from "./LocationSearch";

interface StartLocationFieldProps {
  disabled: boolean;
}

export default function StartLocationField({
  disabled,
}: StartLocationFieldProps) {
  const t = useTranslations("SidebarForm");
  const setUserLocation = useLocationStore((s) => s.setUserLocation);
  const syncLocationToParams = useRouteFormStore((s) => s.syncLocationToParams);
  const { getCurrentLocation } = useGeolocation();
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [locationError, setLocationError] = useState(false);

  const handleLocationSelect = (location: { lat: number; lon: number }) => {
    setUserLocation([location.lat, location.lon]);
    syncLocationToParams(location.lat, location.lon);
  };

  const handleUseCurrentLocation = () => {
    setIsGettingLocation(true);
    setLocationError(false);

    getCurrentLocation(
      ([latitude, longitude]) => {
        setUserLocation([latitude, longitude]);
        syncLocationToParams(latitude, longitude);
        setIsGettingLocation(false);
      },
      () => {
        setIsGettingLocation(false);
        setLocationError(true);
      },
    );
  };

  return (
    <div>
      <label
        className="block text-sm font-medium text-gray-300 mb-2"
        htmlFor="location-search"
      >
        {t("startingLocation")}
      </label>
      <div className="flex gap-1">
        <div className="flex-1">
          <LocationSearch
            onLocationSelect={handleLocationSelect}
            placeholder={t("searchLocationPlaceholder")}
            disabled={disabled}
          />
        </div>
        <button
          type="button"
          title={t("useCurrentLocation")}
          aria-label={t("useCurrentLocation")}
          onClick={handleUseCurrentLocation}
          disabled={isGettingLocation || disabled}
          className="px-3 py-2 dark:bg-gray-800 dark:hover:bg-gray-700 border dark:border-gray-700 rounded-md dark:text-white flex items-center bg-gray-200 hover:bg-gray-300 transition-colors border-gray-400"
          data-umami-event="Use current location"
          data-umami-event-source="sidebar"
        >
          {locationError ? (
            <LocateOff size={16} />
          ) : (
            <Locate
              size={16}
              className={isGettingLocation ? "animate-spin" : ""}
            />
          )}
        </button>
      </div>
    </div>
  );
}
