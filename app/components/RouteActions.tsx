"use client";

import { useShallow } from "zustand/react/shallow";

import { Shuffle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLocationStore, useNotificationStore } from "../../stores";
import { useRouteGeneration } from "../hooks/useRouteGeneration";
import AcceptRouteButton from "./AcceptRouteButton";
import ActionButton from "./ActionButton";
import GenerateRouteButton from "./GenerateRouteButton";
import ResetRouteButton from "./ResetRouteButton";

interface RouteActionsProps {
  /** Where the buttons are shown, for analytics. */
  source: string;
  /** Leave the first generation to the surrounding form's submit handler. */
  submitsForm?: boolean;
}

export default function RouteActions({
  source,
  submitsForm = false,
}: RouteActionsProps) {
  const t = useTranslations("RouteActions");
  const {
    generatedRoute,
    resetRoute,
    acceptRoute,
    isRouteAccepted,
    isSavingRoute,
  } = useLocationStore(
    useShallow((state) => ({
      generatedRoute: state.generatedRoute,
      resetRoute: state.resetRoute,
      acceptRoute: state.acceptRoute,
      isRouteAccepted: state.isRouteAccepted,
      isSavingRoute: state.isSavingRoute,
    })),
  );
  const showNotification = useNotificationStore((s) => s.showNotification);
  const { generateRoute, isGeneratingRoute } = useRouteGeneration();
  const umamiEventData = { source };

  if (!generatedRoute) {
    return (
      <GenerateRouteButton
        isGeneratingRoute={isGeneratingRoute}
        onSubmit={submitsForm ? undefined : () => void generateRoute()}
        umamiEventData={umamiEventData}
      />
    );
  }

  const handleAccept = async () => {
    if (!(await acceptRoute())) {
      showNotification(t("saveFailed"), { variant: "error", durationMs: 8000 });
    }
  };

  const isBusy = isGeneratingRoute || isSavingRoute;

  return (
    <div className="flex gap-2 flex-wrap">
      {!isRouteAccepted && (
        <>
          <AcceptRouteButton
            onAccept={handleAccept}
            disabled={isBusy}
            className="flex-1 whitespace-nowrap"
            umamiEventData={umamiEventData}
          />
          <ActionButton
            onClick={() => void generateRoute()}
            disabled={isBusy}
            icon={<Shuffle size={16} />}
            className="flex-1 whitespace-nowrap"
            umamiEventName="Try another route"
            umamiEventData={umamiEventData}
          >
            {t("tryAnother")}
          </ActionButton>
        </>
      )}
      <ResetRouteButton
        onReset={resetRoute}
        disabled={isBusy}
        className="flex-1 whitespace-nowrap"
        umamiEventData={umamiEventData}
      />
    </div>
  );
}
