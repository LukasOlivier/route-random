"use client";

import { useShallow } from "zustand/react/shallow";

import { Clock, Ruler } from "lucide-react";
import { useTranslations } from "next-intl";
import { Mode, Pace, useRouteFormStore } from "../../stores";
import {
  blurOnEnter,
  inputClassName,
  scrollIntoViewOnFocus,
  selectClassName,
} from "../utils/formFields";

interface RouteLengthFieldsProps {
  disabled: boolean;
}

/** Asks for an activity and, depending on the mode, a distance or duration. */
export default function RouteLengthFields({
  disabled,
}: RouteLengthFieldsProps) {
  const t = useTranslations("SidebarForm");
  const { mode, pace, distance, time, setPace, setDistance, setTime } =
    useRouteFormStore(
      useShallow((state) => ({
        mode: state.mode,
        pace: state.pace,
        distance: state.distance,
        time: state.time,
        setPace: state.setPace,
        setDistance: state.setDistance,
        setTime: state.setTime,
      })),
    );

  // The assumed speed only matters when converting a duration to a distance.
  const showSpeed = mode === Mode.TIME;
  const paceOptions = [
    { value: Pace.WALKING, label: t(showSpeed ? "walkingPace" : "walking") },
    { value: Pace.RUNNING, label: t(showSpeed ? "runningPace" : "running") },
    { value: Pace.CYCLING, label: t(showSpeed ? "cyclingPace" : "cycling") },
  ];

  const paceItems = paceOptions.map((pace) => (
    <option
      key={pace.value}
      value={pace.value}
      className="dark:bg-gray-800 dark:text-gray-200 p-2 bg-gray-300 text-gray-800"
    >
      {pace.label}
    </option>
  ));

  const lengthField =
    mode === Mode.DISTANCE ? (
      <div>
        <label htmlFor="distance" className="block text-sm font-medium mb-1">
          {t("desiredDistance")}
        </label>
        <div className="relative">
          <Ruler className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <input
            id="distance"
            name="distance"
            type="number"
            inputMode="decimal"
            enterKeyHint="done"
            step="0.1"
            min="0.1"
            value={distance}
            disabled={disabled}
            onChange={(e) => {
              setDistance(e.target.value);
            }}
            onKeyDown={blurOnEnter}
            onFocus={scrollIntoViewOnFocus}
            placeholder={t("distancePlaceholder")}
            className={inputClassName}
            required
          />
        </div>
      </div>
    ) : (
      <div>
        <label htmlFor="time" className="block text-sm font-medium mb-1">
          {t("desiredDuration")}
        </label>
        <div className="relative">
          <Clock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <input
            id="time"
            name="time"
            type="number"
            inputMode="numeric"
            enterKeyHint="done"
            min="1"
            value={time}
            disabled={disabled}
            onChange={(e) => {
              setTime(e.target.value);
            }}
            onKeyDown={blurOnEnter}
            onFocus={scrollIntoViewOnFocus}
            placeholder={t("timePlaceholder")}
            className={inputClassName}
            required
          />
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-2">
      {lengthField}
      <div>
        <label htmlFor="pace" className="block text-sm font-medium mb-1 ">
          {t("activity")}
        </label>
        <select
          className={selectClassName}
          disabled={disabled}
          onChange={(e) => {
            setPace(e.target.value as Pace);
          }}
          onFocus={scrollIntoViewOnFocus}
          value={pace}
          id="pace"
          name="pace"
        >
          {paceItems}
        </select>
      </div>
    </div>
  );
}
