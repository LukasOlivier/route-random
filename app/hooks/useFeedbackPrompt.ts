"use client";

import { useEffect, useRef, useState } from "react";
import { useLocationStore } from "@/stores/store";

export type FeedbackContext = "accept" | "no-fit" | "general";

const RESETS_BEFORE_PROMPT = 3;

/** Decides when to ask for feedback, and which kind of feedback to ask for. */
export function useFeedbackPrompt() {
  const generatedRoute = useLocationStore((s) => s.generatedRoute);
  const isRouteAccepted = useLocationStore((s) => s.isRouteAccepted);
  const [isOpen, setIsOpen] = useState(false);
  const [context, setContext] = useState<FeedbackContext>("accept");
  const resetCountRef = useRef(0);

  useEffect(() => {
    if (isRouteAccepted && generatedRoute) {
      setIsOpen(
        Math.random() < parseFloat(process.env.FEEDBACK_PROBABILITY || "0.5"),
      );
      setContext("accept");
      resetCountRef.current = 0;
    }
  }, [isRouteAccepted, generatedRoute]);

  useEffect(() => {
    if (generatedRoute || isRouteAccepted) return;

    resetCountRef.current += 1;
    if (resetCountRef.current >= RESETS_BEFORE_PROMPT) {
      resetCountRef.current = 0;
      setIsOpen(true);
      setContext("no-fit");
    }
  }, [generatedRoute, isRouteAccepted]);

  const openGeneral = () => {
    setContext("general");
    setIsOpen(true);
  };

  const close = () => setIsOpen(false);

  return { isOpen, context, openGeneral, close };
}
