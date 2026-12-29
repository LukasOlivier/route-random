"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import SidebarInteractive from "./SidebarInteractive";
import MobileBottomBar from "./MobileBottomBar";
import FloatingActions from "./FloatingActions";
import NotificationCenter from "./NotificationCenter";
import MapWrapper from "./MapWrapper";
import FeedbackWidget from "./FeedbackWidget";
import { useFeedbackPrompt } from "@/app/hooks/useFeedbackPrompt";
import { useLocationTracking } from "@/app/hooks/useLocationTracking";
import { useRouteFromUrl } from "@/app/hooks/useRouteFromUrl";
import { getLastRouteIdFromStorage, useLocationStore } from "@/stores/store";
import { useRouteFormStore } from "@/stores";

interface ClientPageWrapperProps {
  children?: React.ReactNode;
}

export default function ClientPageWrapper({
  children,
}: ClientPageWrapperProps) {
  const t = useTranslations("Page");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const feedback = useFeedbackPrompt();
  useLocationTracking();

  const generatedRoute = useLocationStore((s) => s.generatedRoute);
  const routeId = useLocationStore((s) => s.routeId);
  const distance = useRouteFormStore((s) => s.distance);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 1023px)");

    const hasRouteId =
      Boolean(new URLSearchParams(window.location.search).get("route")) ||
      Boolean(getLastRouteIdFromStorage()) ||
      Boolean(routeId);

    if (mediaQuery.matches && !hasRouteId) {
      setIsSidebarOpen(true);
    } else if (hasRouteId) {
      setIsSidebarOpen(false);
    }
  }, [routeId]);

  const hasRoute = Boolean(generatedRoute);
  const loopCount = useLocationStore((s) => s.loopCount);
  useEffect(() => {
    // Show the new route instead of leaving the mobile menu on top of it.
    if (hasRoute) setIsSidebarOpen(false);
  }, [hasRoute, loopCount]);

  const { isLoading: isLoadingRoute } = useRouteFromUrl();

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const handleFullscreenToggle = (nextIsFullscreen: boolean) => {
    setIsFullscreen(nextIsFullscreen);
    feedback.close();
  };

  return (
    <>
      <NotificationCenter offsetForSidebar={!isFullscreen} />
      <FloatingActions
        isSidebarOpen={isSidebarOpen}
        isFullscreen={isFullscreen}
        isLoadingRoute={isLoadingRoute}
        onToggleSidebar={toggleSidebar}
        onToggleFullscreen={handleFullscreenToggle}
        onOpenFeedback={feedback.openGeneral}
      />
      {isSidebarOpen && (
        <button
          type="button"
          aria-label={t("toggleMenu")}
          className="fixed inset-0 bg-black/50 z-9999 lg:hidden"
          onClick={toggleSidebar}
          data-umami-event="Close menu overlay"
          data-umami-event-source="mobile"
        />
      )}

      <div className="flex min-h-screen w-full flex-row">
        {!isFullscreen && (
          <SidebarInteractive
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
          />
        )}

        {isLoadingRoute ? (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-500">
            {t("loadingRoute")}
          </div>
        ) : (
          <MapWrapper />
        )}
      </div>

      {!isFullscreen && (
        // Full width, so let clicks through to the sidebar underneath.
        <div className="pointer-events-none w-full flex justify-center fixed top-4 left-1/2 lg:left-[62.5%] -translate-x-1/2 z-1000 items-center gap-2">
          {children}
        </div>
      )}

      {!isFullscreen && <MobileBottomBar />}

      {feedback.isOpen && (
        <FeedbackWidget
          key={feedback.context}
          routeId={routeId || undefined}
          generatedDistance={
            feedback.context === "no-fit"
              ? distance
                ? parseFloat(distance) * 1000
                : undefined
              : generatedRoute?.distance
          }
          requestedDistance={distance ? parseFloat(distance) : undefined}
          isAcceptFlow={feedback.context === "accept"}
          isNoFitFlow={feedback.context === "no-fit"}
          isGeneralFeedback={feedback.context === "general"}
          customTitle={
            feedback.context === "no-fit" ? t("noFitPrompt") : undefined
          }
          onClose={feedback.close}
        />
      )}
    </>
  );
}
