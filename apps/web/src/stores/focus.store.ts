"use client";

import { create } from "zustand";
import { browserApi } from "@/lib/api/browser";
import type { FocusSession } from "@/lib/api/contracts";
import { usePlannerStore } from "@/stores/planner.store";
import {
  didPomodoroFocusComplete,
  showPomodoroCompletion,
} from "@/lib/notifications";

interface FocusState {
  activeSession: FocusSession | null;
  pendingSwitchTaskId: string | null;
  pendingSwitchOpenPomodoro: boolean;
  finishingSessionId: string | null;
  pomodoroDialogOpen: boolean;
  isMutating: boolean;
  initialized: boolean;
  initialize: (session: FocusSession | null) => void;
  reset: () => void;
  requestStart: (
    taskId: string,
    options?: { openPomodoro?: boolean },
  ) => Promise<void>;
  confirmSwitch: () => Promise<void>;
  cancelSwitch: () => void;
  setPomodoroDialogOpen: (open: boolean) => void;
  startPomodoro: (settings: {
    focusMinutes: number;
    shortBreakMinutes: number;
    longBreakMinutes: number;
  }) => Promise<void>;
  advancePomodoro: () => Promise<void>;
  takePomodoroBreak: () => Promise<void>;
  stopPomodoro: () => Promise<void>;
  pause: () => Promise<void>;
  resume: (skipBreak?: boolean) => Promise<void>;
  requestFinish: () => void;
  cancelFinish: () => void;
  confirmFinish: (markTaskDone: boolean) => Promise<void>;
  heartbeat: () => Promise<void>;
}

let focusRequestGeneration = 0;

const notifyPomodoroCompletion = (
  previous: FocusSession | null,
  next: FocusSession,
) => {
  if (didPomodoroFocusComplete(previous, next)) {
    showPomodoroCompletion(next);
  }
};

const emptyState = {
  activeSession: null,
  pendingSwitchTaskId: null,
  pendingSwitchOpenPomodoro: false,
  finishingSessionId: null,
  pomodoroDialogOpen: false,
  isMutating: false,
  initialized: false,
} satisfies Pick<
  FocusState,
  | "activeSession"
  | "pendingSwitchTaskId"
  | "pendingSwitchOpenPomodoro"
  | "finishingSessionId"
  | "pomodoroDialogOpen"
  | "isMutating"
  | "initialized"
>;

export const useFocusStore = create<FocusState>()((set, get) => {
  const startTask = async (
    taskId: string,
    openPomodoro = false,
  ): Promise<void> => {
    if (get().isMutating) return;
    const generation = focusRequestGeneration;
    set({ isMutating: true });

    try {
      const result = await browserApi.focus.startSession(taskId);
      if (generation !== focusRequestGeneration) return;

      usePlannerStore.getState().applyTaskUpdates(result.taskUpdates);
      set({
        activeSession: result.session,
        pendingSwitchTaskId: null,
        pendingSwitchOpenPomodoro: false,
        pomodoroDialogOpen: openPomodoro,
      });
    } finally {
      if (generation === focusRequestGeneration) {
        set({ isMutating: false });
      }
    }
  };

  return {
    ...emptyState,

    initialize: (session) => {
      focusRequestGeneration += 1;
      set({
        ...emptyState,
        activeSession: session,
        initialized: true,
      });
    },

    reset: () => {
      focusRequestGeneration += 1;
      set({ ...emptyState });
    },

    requestStart: async (taskId, options) => {
      const active = get().activeSession;
      const openPomodoro = Boolean(options?.openPomodoro);
      if (
        active &&
        active.status === "running" &&
        active.taskId !== taskId
      ) {
        set({
          pendingSwitchTaskId: taskId,
          pendingSwitchOpenPomodoro: openPomodoro,
        });
        return;
      }
      await startTask(taskId, openPomodoro);
    },

    confirmSwitch: async () => {
      const taskId = get().pendingSwitchTaskId;
      const openPomodoro = get().pendingSwitchOpenPomodoro;
      if (!taskId) return;
      set({
        pendingSwitchTaskId: null,
        pendingSwitchOpenPomodoro: false,
      });
      await startTask(taskId, openPomodoro);
    },

    cancelSwitch: () =>
      set({
        pendingSwitchTaskId: null,
        pendingSwitchOpenPomodoro: false,
      }),

    setPomodoroDialogOpen: (open) => set({ pomodoroDialogOpen: open }),

    startPomodoro: async (settings) => {
      const active = get().activeSession;
      if (!active || active.pomodoroEnabled || get().isMutating) return;

      const generation = focusRequestGeneration;
      set({ isMutating: true });
      try {
        const result = await browserApi.focus.startPomodoro(active.id, settings);
        if (generation !== focusRequestGeneration) return;

        usePlannerStore.getState().applyTaskUpdates(result.taskUpdates);
        set({ activeSession: result.session });
      } finally {
        if (generation === focusRequestGeneration) {
          set({ isMutating: false });
        }
      }
    },

    advancePomodoro: async () => {
      const active = get().activeSession;
      if (!active?.pomodoroEnabled || get().isMutating) return;

      const generation = focusRequestGeneration;
      set({ isMutating: true });
      try {
        const result = await browserApi.focus.advancePomodoro(active.id);
        if (generation !== focusRequestGeneration) return;

        usePlannerStore.getState().applyTaskUpdates(result.taskUpdates);
        notifyPomodoroCompletion(active, result.session);
        set({ activeSession: result.session });
      } finally {
        if (generation === focusRequestGeneration) {
          set({ isMutating: false });
        }
      }
    },

    takePomodoroBreak: async () => {
      const active = get().activeSession;
      if (
        !active?.pomodoroEnabled ||
        active.pomodoroPhase !== "focus" ||
        get().isMutating
      ) {
        return;
      }

      const generation = focusRequestGeneration;
      set({ isMutating: true });
      try {
        const result = await browserApi.focus.takePomodoroBreak(active.id);
        if (generation !== focusRequestGeneration) return;

        usePlannerStore.getState().applyTaskUpdates(result.taskUpdates);
        set({ activeSession: result.session });
      } finally {
        if (generation === focusRequestGeneration) {
          set({ isMutating: false });
        }
      }
    },

    stopPomodoro: async () => {
      const active = get().activeSession;
      if (!active?.pomodoroEnabled || get().isMutating) return;

      const generation = focusRequestGeneration;
      set({ isMutating: true });
      try {
        const result = await browserApi.focus.stopPomodoro(active.id);
        if (generation !== focusRequestGeneration) return;

        usePlannerStore.getState().applyTaskUpdates(result.taskUpdates);
        set({ activeSession: result.session });
      } finally {
        if (generation === focusRequestGeneration) {
          set({ isMutating: false });
        }
      }
    },

    pause: async () => {
      const active = get().activeSession;
      const runningPomodoroBreak =
        active?.pomodoroEnabled &&
        (active.pomodoroPhase === "short_break" ||
          active.pomodoroPhase === "long_break") &&
        Boolean(active.pomodoroPhaseEndsAt);
      if (
        !active ||
        (active.status !== "running" && !runningPomodoroBreak) ||
        get().isMutating
      ) {
        return;
      }

      const generation = focusRequestGeneration;
      set({ isMutating: true });
      try {
        const result = await browserApi.focus.pause(active.id);
        if (generation !== focusRequestGeneration) return;

        usePlannerStore.getState().applyTaskUpdates(result.taskUpdates);
        notifyPomodoroCompletion(active, result.session);
        set({ activeSession: result.session });
      } finally {
        if (generation === focusRequestGeneration) {
          set({ isMutating: false });
        }
      }
    },

    resume: async (skipBreak = false) => {
      const active = get().activeSession;
      if (!active || active.status === "completed" || get().isMutating) {
        return;
      }

      const generation = focusRequestGeneration;
      set({ isMutating: true });
      try {
        const result = await browserApi.focus.resume(active.id, skipBreak);
        if (generation !== focusRequestGeneration) return;

        usePlannerStore.getState().applyTaskUpdates(result.taskUpdates);
        notifyPomodoroCompletion(active, result.session);
        set({ activeSession: result.session });
      } finally {
        if (generation === focusRequestGeneration) {
          set({ isMutating: false });
        }
      }
    },

    requestFinish: () => {
      const active = get().activeSession;
      if (!active || active.status === "completed") return;
      set({ finishingSessionId: active.id });
    },

    cancelFinish: () => set({ finishingSessionId: null }),

    confirmFinish: async (markTaskDone) => {
      const sessionId =
        get().finishingSessionId ?? get().activeSession?.id ?? null;
      if (!sessionId || get().isMutating) return;

      const generation = focusRequestGeneration;
      set({ isMutating: true });
      try {
        const result = await browserApi.focus.finish(sessionId, markTaskDone);
        if (generation !== focusRequestGeneration) return;

        usePlannerStore.getState().applyTaskUpdates(result.taskUpdates);
        set({
          activeSession: null,
          finishingSessionId: null,
        });
      } finally {
        if (generation === focusRequestGeneration) {
          set({ isMutating: false });
        }
      }
    },

    heartbeat: async () => {
      const active = get().activeSession;
      if (!active || active.status !== "running") return;

      const generation = focusRequestGeneration;
      try {
        const result = await browserApi.focus.heartbeat(active.id);
        if (generation !== focusRequestGeneration) return;

        usePlannerStore.getState().applyTaskUpdates(result.taskUpdates);
        if (get().activeSession?.id === result.session.id) {
          notifyPomodoroCompletion(active, result.session);
          set({ activeSession: result.session });
        }
      } catch {
        // A missed heartbeat is not fatal: the next one catches up.
      }
    },
  };
});
