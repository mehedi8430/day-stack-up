"use client";

import * as React from "react";
import { browserApi } from "@/lib/api/browser";
import { useFocusStore } from "@/stores/focus.store";
import { FinishFocusDialog } from "@/app/planner/_components/focus-dialogs";
import { PlannerTimerBar } from "@/app/planner/_components/planner-timer-bar";
import { FocusPomodoroDialog } from "@/app/planner/_components/focus-pomodoro-dialog";
import { NotificationPermissionPrompt } from "@/components/notification-permission-prompt";

export function GlobalFocusTimer() {
  const initializeFocus = useFocusStore((state) => state.initialize);
  const resetFocus = useFocusStore((state) => state.reset);
  const activeFocusStatus = useFocusStore(
    (state) => state.activeSession?.status,
  );

  React.useEffect(() => {
    let active = true;
    initializeFocus(null);

    void browserApi.focus
      .getActive()
      .then(({ session }) => {
        if (!active) return;
        const current = useFocusStore.getState().activeSession;
        if (current === null) {
          initializeFocus(session);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          console.error("Could not load the active focus session", error);
        }
      });

    return () => {
      active = false;
      resetFocus();
    };
  }, [initializeFocus, resetFocus]);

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
      <NotificationPermissionPrompt />
    </>
  );
}
