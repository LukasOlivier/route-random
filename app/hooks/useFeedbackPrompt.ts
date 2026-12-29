"use client";

import { useEffect, useRef, useState } from "react";
import { useLocationStore } from "@/stores/store";

export type FeedbackContext = "accept" | "no-fit" | "general";

const LOOPS_BEFORE_PROMPT = 3;

/** Decides when to ask for feedback, and which kind of feedback to ask for. */
export function useFeedbackPrompt() {
  const generatedRoute = useLocationStore((s) => s.generatedRoute);
  const isRouteAccepted = useLocationStore((s) => s.isRouteAccepted);
  const loopCount = useLocationStore((s) => s.loopCount);
  const [isOpen, setIsOpen] = useState(false);
  const [context, setContext] = useState<FeedbackContext>("accept");
  // Number of loops that had been generated at the last accept or prompt.
  const countedLoopsRef = useRef(loopCount);

  useEffect(() => {
    if (isRouteAccepted && generatedRoute) {
      setIsOpen(
        Math.random() < parseFloat(process.env.FEEDBACK_PROBABILITY || "0.5"),
      );
      setContext("accept");
      countedLoopsRef.current = loopCount;
    }
  }, [isRouteAccepted, generatedRoute, loopCount]);

  useEffect(() => {
    if (loopCount - countedLoopsRef.current >= LOOPS_BEFORE_PROMPT) {
      countedLoopsRef.current = loopCount;
      setIsOpen(true);
      setContext("no-fit");
    }
  }, [loopCount]);

  const openGeneral = () => {
    setContext("general");
    setIsOpen(true);
  };

  const close = () => setIsOpen(false);

  return { isOpen, context, openGeneral, close };
}
