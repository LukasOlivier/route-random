"use client";

import { Menu, MessageCircleMore, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLocationStore } from "../../stores";
import DownloadButton from "./DownloadButton";
import FloatingButton from "./FloatingButton";
import FullscreenButton from "./FullscreenButton";
import LegendButton from "./LegendButton";
import ShareButton from "./ShareButton";
import TrackUserLocationButton from "./TrackUserLocationButton";

interface FloatingActionsProps {
  isSidebarOpen: boolean;
  isFullscreen: boolean;
  isLoadingRoute: boolean;
  onToggleSidebar: () => void;
  onToggleFullscreen: (nextIsFullscreen: boolean) => void;
  onOpenFeedback: () => void;
}

export default function FloatingActions({
  isSidebarOpen,
  isFullscreen,
  isLoadingRoute,
  onToggleSidebar,
  onToggleFullscreen,
  onOpenFeedback,
}: FloatingActionsProps) {
  const t = useTranslations("Page");
  const feedbackT = useTranslations("Feedback");
  const isTracking = useLocationStore((s) => s.isTrackingLocation);

  return (
    <div
      className={`fixed right-4 z-999999 flex flex-col items-end gap-2 pt-4`}
    >
      {!isFullscreen && (
        <FloatingButton
          onClick={onToggleSidebar}
          ariaLabel={t("toggleMenu")}
          hideOnDesktop={true}
          umamiEvent="Toggle menu"
          umamiEventData={{ source: "floating-actions" }}
        >
          {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </FloatingButton>
      )}
      {!isSidebarOpen && !isLoadingRoute && !isFullscreen && (
        <>
          <LegendButton />
          <TrackUserLocationButton />
          <DownloadButton />
          <ShareButton />
          <FloatingButton
            onClick={onOpenFeedback}
            ariaLabel={feedbackT("generalFeedbackButton")}
            title={feedbackT("generalFeedbackButton")}
            className="hidden lg:flex"
            showTextOnDesktop
            umamiEvent="Open general feedback"
          >
            <MessageCircleMore size={20} />
            {feedbackT("generalFeedbackButton")}
          </FloatingButton>
        </>
      )}
      {!isSidebarOpen && (
        <FloatingButton
          onClick={onOpenFeedback}
          ariaLabel={feedbackT("generalFeedbackButton")}
          hideOnDesktop={true}
          umamiEvent="Open general feedback"
        >
          <MessageCircleMore size={20} />
        </FloatingButton>
      )}
      {/* Following stops when the map is moved, so keep a way back. */}
      {!isSidebarOpen && isFullscreen && isTracking && (
        <TrackUserLocationButton />
      )}
      {!isSidebarOpen && (
        <FullscreenButton
          isFullscreen={isFullscreen}
          onToggle={onToggleFullscreen}
        />
      )}
    </div>
  );
}
