"use client";

import * as React from "react";
import type { FocusSession } from "@/lib/api/contracts";
import { browserApi } from "@/lib/api/browser";
import { useFocusStore } from "@/stores/focus.store";
import { FinishFocusDialog } from "@/app/planner/_components/focus-dialogs";
import { PlannerTimerBar } from "@/app/planner/_components/planner-timer-bar";
import { FocusPomodoroDialog } from "@/app/planner/_components/focus-pomodoro-dialog";

export function GlobalFocusTimer({
  initialFocusSession,
}: {
  initialFocusSession: FocusSession | null;
}) {
  const initializeFocus = useFocusStore((state) => state.initialize);
  const resetFocus = useFocusStore((state) => state.reset);
  const activeFocusStatus = useFocusStore(
    (state) => state.activeSession?.status,
  );

  React.useEffect(() => {
    let active = true;
    initializeFocus(initialFocusSession);

    void browserApi.focus
      .getActive()
      .then(({ session }) => {
        if (!active) return;
        const current = useFocusStore.getState().activeSession;
        if (current?.id === initialFocusSession?.id) {
          initializeFocus(session);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      resetFocus();
    };
  }, [initialFocusSession, initializeFocus, resetFocus]);

  React.useEffect(() => {
    if (activeFocusStatus !== "running") return;
    const timer = window.setInterval(() => {
      void useFocusStore.getState().heartbeat();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [activeFocusStatus]);

  return (
    <>
      <PlannerTimerBar />
      <FinishFocusDialog />
      <FocusPomodoroDialog />
    </>
  );
}
