"use client";

import { useShallow } from "zustand/react/shallow";

import { useEffect } from "react";
import ToggleModeButton from "./ToggleModeButton";
import GenerateRouteButton from "./GenerateRouteButton";
import AcceptRouteButton from "./AcceptRouteButton";
import ResetRouteButton from "./ResetRouteButton";
import { useLocationStore, Mode, useRouteFormStore } from "../../stores";
import RouteLengthFields from "./RouteLengthFields";
import StartLocationField from "./StartLocationField";
import { useRouteGeneration } from "../hooks/useRouteGeneration";
import { useTranslations } from "next-intl";
import type { RoutePattern } from "../utils/routePatterns";
import { scrollIntoViewOnFocus, selectClassName } from "../utils/formFields";

const FORM_ID = "route-form";

const handleFormPointerDown = (e: React.PointerEvent<HTMLFormElement>) => {
  const target = e.target as HTMLElement;
  const isInteractive = target.closest(
    "input, select, textarea, button, label",
  );
  const active = document.activeElement;
  if (
    !isInteractive &&
    active instanceof HTMLElement &&
    active !== document.body
  ) {
    active.blur();
  }
};

export default function SidebarForm() {
  const t = useTranslations("SidebarForm");
  const tSidebar = useTranslations("Sidebar");

  const {
    setUserLocation,
    initializeFromStorage,
    generatedRoute,
    resetRoute,
    acceptRoute,
    isRouteAccepted,
  } = useLocationStore(
    useShallow((state) => ({
      setUserLocation: state.setUserLocation,
      initializeFromStorage: state.initializeFromStorage,
      generatedRoute: state.generatedRoute,
      resetRoute: state.resetRoute,
      acceptRoute: state.acceptRoute,
      isRouteAccepted: state.isRouteAccepted,
    })),
  );

  const {
    mode,
    pattern,
    distance,
    time,
    setMode,
    setPattern,
    initializeFromParams,
  } = useRouteFormStore(
    useShallow((state) => ({
      mode: state.mode,
      pattern: state.pattern,
      distance: state.distance,
      time: state.time,
      setMode: state.setMode,
      setPattern: state.setPattern,
      initializeFromParams: state.initializeFromParams,
    })),
  );

  const { generateRoute, isGeneratingRoute } = useRouteGeneration();

  useEffect(() => {
    initializeFromParams();
    initializeFromStorage();

    const sp = new URLSearchParams(window.location.search);
    const lat = sp.get("lat");
    const lon = sp.get("lon");
    if (lat !== null && lon !== null) {
      const parsedLat = parseFloat(lat);
      const parsedLon = parseFloat(lon);
      if (!isNaN(parsedLat) && !isNaN(parsedLon)) {
        setUserLocation([parsedLat, parsedLon]);
      }
    }
  }, [initializeFromParams, initializeFromStorage, setUserLocation]);

  const handleGenerateRoute = async (e: React.FormEvent) => {
    e.preventDefault();

    // Values are already controlled by the store, so no need to read FormData.
    await generateRoute({
      distance,
      time,
    });
  };

  const routePatternOptions = [
    { value: "all", label: tSidebar("allPattern") },
    { value: "circle", label: tSidebar("circlePattern") },
    { value: "rectangle", label: tSidebar("rectanglePattern") },
  ] satisfies Array<{ value: RoutePattern; label: string }>;

  const handleAcceptRoute = () => {
    acceptRoute();
  };

  const handleResetRoute = () => {
    resetRoute();
  };

  return (
    <form
      id={FORM_ID}
      onSubmit={handleGenerateRoute}
      onPointerDown={handleFormPointerDown}
      className="flex flex-col gap-4 grow mb-4"
    >
      <div className="w-full flex gap-2">
        <ToggleModeButton
          text={t("distanceMode")}
          selected={mode === Mode.DISTANCE}
          disabled={!!generatedRoute}
          onClick={() => {
            setMode(Mode.DISTANCE);
          }}
        />
        <ToggleModeButton
          text={t("timeMode")}
          selected={mode === Mode.TIME}
          disabled={!!generatedRoute}
          onClick={() => {
            setMode(Mode.TIME);
          }}
        />
      </div>
      <div className="flex flex-col gap-4">
        <RouteLengthFields disabled={!!generatedRoute} />
        <div className="space-y-2">
          <label
            htmlFor="route-pattern"
            className="block text-sm font-medium text-gray-300"
          >
            {tSidebar("routePattern")}
          </label>
          <select
            id="route-pattern"
            name="route-pattern"
            value={pattern}
            disabled={!!generatedRoute}
            onChange={(e) => {
              setPattern(e.target.value as RoutePattern);
            }}
            onFocus={scrollIntoViewOnFocus}
            className={selectClassName}
          >
            {routePatternOptions.map((option) => (
              <option
                key={option.value}
                value={option.value}
                className="dark:bg-gray-800 dark:text-gray-200 bg-gray-300 text-gray-800"
              >
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <StartLocationField disabled={!!generatedRoute} />

        <div className="hidden lg:block">
          {generatedRoute ? (
            <div className="flex gap-2 flex-wrap">
              {!isRouteAccepted && (
                <AcceptRouteButton
                  onAccept={handleAcceptRoute}
                  className="flex-1"
                  umamiEventData={{ source: "sidebar" }}
                />
              )}
              <ResetRouteButton
                onReset={handleResetRoute}
                className="flex-1"
                umamiEventData={{ source: "sidebar" }}
              />
            </div>
          ) : (
            <GenerateRouteButton
              isGeneratingRoute={isGeneratingRoute}
              umamiEventData={{ source: "sidebar" }}
            />
          )}
        </div>
      </div>
    </form>
  );
}
