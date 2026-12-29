import type { FocusEvent, KeyboardEvent } from "react";

// text-base (16px) on mobile prevents iOS Safari from zooming on focus.
export const inputClassName =
  "w-full bg-gray-800 rounded-md pl-10 pr-3 py-2 border border-gray-700 text-base md:text-sm";
export const selectClassName =
  "w-full dark:bg-gray-800 rounded-md px-3 py-2 border dark:border-gray-700 border-gray-400 bg-gray-200 dark:text-white text-base md:text-sm";

const isTouchDevice = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(pointer: coarse)").matches;

export const blurOnEnter = (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === "Enter" && isTouchDevice()) {
    e.preventDefault();
    e.currentTarget.blur();
  }
};

export const scrollIntoViewOnFocus = (
  e: FocusEvent<HTMLInputElement | HTMLSelectElement>,
) => {
  if (!isTouchDevice()) return;
  const el = e.currentTarget;
  window.setTimeout(() => {
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, 300);
};
