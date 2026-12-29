"use client";

import { useShallow } from "zustand/react/shallow";
import { LocateFixed, Navigation, NavigationOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLocationStore } from "../../stores";
import FloatingButton from "./FloatingButton";

export default function TrackUserLocationButton() {
  const t = useTranslations("TrackUserLocationButton");
  const {
    isTrackingLocation,
    isFollowingLocation,
    setLocationTracking,
    setFollowingLocation,
  } = useLocationStore(
    useShallow((state) => ({
      isTrackingLocation: state.isTrackingLocation,
      isFollowingLocation: state.isFollowingLocation,
      setLocationTracking: state.setLocationTracking,
      setFollowingLocation: state.setFollowingLocation,
    })),
  );

  const action = !isTrackingLocation
    ? {
        name: "start",
        label: t("trackLocation"),
        event: "Start location tracking",
        icon: <NavigationOff size={20} />,
        run: () => setLocationTracking(true),
      }
    : isFollowingLocation
      ? {
          name: "stop",
          label: t("stopTracking"),
          event: "Stop location tracking",
          icon: <Navigation size={20} />,
          run: () => setLocationTracking(false),
        }
      : {
          name: "recenter",
          label: t("backToLocation"),
          event: "Recenter on location",
          icon: <LocateFixed size={20} />,
          run: () => setFollowingLocation(true),
        };

  return (
    <FloatingButton
      onClick={action.run}
      variant={isTrackingLocation ? "active" : "default"}
      ariaLabel={action.label}
      hideOnDesktop={true}
      umamiEvent={action.event}
      umamiEventData={{ source: "floating-actions", action: action.name }}
    >
      {action.icon}
    </FloatingButton>
  );
}
