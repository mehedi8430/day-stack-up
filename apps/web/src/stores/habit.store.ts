"use client";

import { create } from "zustand";
import type { Habit } from "../lib/types";
import { getCurrentWeekStartUtcDateKey, toKey } from "../lib/date";
import { browserApi } from "@/lib/api/browser";
import type { CompletionRow } from "@/lib/api/contracts";

function genId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function completionKey(habitId: string, date: Date): string {
  return `${habitId}__${toKey(date)}`;
}

function buildCompletionMap(
  completions: CompletionRow[],
): Record<string, boolean> {
  const completionsMap: Record<string, boolean> = {};
  for (const completion of completions) {
    completionsMap[`${completion.habit_id}__${completion.date}`] =
      completion.completed;
  }
  return completionsMap;
}

let completionRequestId = 0;

interface HabitState {
  habits: Habit[];
  completions: Record<string, boolean>;
  initialized: boolean;
  initialize: (habits: Habit[], completions: CompletionRow[]) => void;
  addHabit: (data: {
    name: string;
    category: string;
    goal: string;
    weeklyTarget: number;
  }) => Promise<void>;
  updateHabit: (
    id: string,
    data: { name: string; category: string; goal: string; weeklyTarget: number }
  ) => Promise<void>;
  archiveHabit: (id: string) => Promise<void>;
  restoreHabit: (id: string) => Promise<void>;
  reorderHabits: (ids: string[]) => Promise<void>;
  toggleCompletion: (habitId: string, date: Date) => Promise<void>;
  setCompletion: (habitId: string, date: Date, completed: boolean) => Promise<void>;
  applyLocalCompletion: (
    habitId: string,
    date: string,
    completed: boolean,
  ) => void;
  refreshCompletions: () => Promise<void>;
  saveNotes: (habitId: string, notes: string | null) => Promise<void>;
  isCompleted: (habitId: string, date: Date) => boolean;
}

export const useHabitStore = create<HabitState>()((set, get) => ({
  habits: [],
  completions: {},
  initialized: false,

  initialize: (habits, completions) => {
    completionRequestId += 1;
    set({
      habits,
      completions: buildCompletionMap(completions),
      initialized: true,
    });
  },

  addHabit: async (data) => {
    const tempId = genId();
    const newHabit: Habit = {
      id: tempId,
      name: data.name,
      goal: data.goal,
      notes: null,
      category: data.category,
      order: get().habits.length,
      createdAt: new Date().toISOString(),
      weeklyTarget: data.weeklyTarget,
      archivedOn: null,
    };
    set((state) => ({ habits: [...state.habits, newHabit] }));
    try {
      const result = await browserApi.habits.create(data);
      set((state) => ({
        habits: state.habits.map((h) =>
          h.id === tempId ? result.habit : h
        ),
      }));
    } catch (error) {
      set((state) => ({
        habits: state.habits.filter((h) => h.id !== tempId),
      }));
      throw error;
    }
  },

  updateHabit: async (id, data) => {
    const prev = get().habits;
    set((state) => ({
      habits: state.habits.map((h) => (h.id === id ? { ...h, ...data } : h)),
    }));
    try {
      await browserApi.habits.update(id, data);
    } catch (error) {
      set({ habits: prev });
      throw error;
    }
  },

  archiveHabit: async (id) => {
    const prev = get().habits;
    set((state) => ({
      habits: state.habits.map((h) =>
        h.id === id
          ? { ...h, archivedOn: getCurrentWeekStartUtcDateKey(new Date()) }
          : h
      ),
    }));
    try {
      const result = await browserApi.habits.archive(id);
      set((state) => ({
        habits: state.habits.map((h) => (h.id === id ? result.habit : h)),
      }));
    } catch (error) {
      set({ habits: prev });
      throw error;
    }
  },

  restoreHabit: async (id) => {
    const prev = get().habits;
    set((state) => ({
      habits: state.habits.map((h) =>
        h.id === id ? { ...h, archivedOn: null } : h
      ),
    }));
    try {
      const result = await browserApi.habits.restore(id);
      set((state) => ({
        habits: state.habits.map((h) => (h.id === id ? result.habit : h)),
      }));
    } catch (error) {
      set({ habits: prev });
      throw error;
    }
  },

  reorderHabits: async (ids) => {
    const prev = get().habits;
    set((state) => ({
      habits: state.habits
        .map((h) => {
          const index = ids.indexOf(h.id);
          return index === -1 ? h : { ...h, order: index };
        })
        .sort((a, b) => a.order - b.order),
    }));
    try {
      await browserApi.habits.reorder(ids);
    } catch (error) {
      set({ habits: prev });
      throw error;
    }
  },

  toggleCompletion: async (habitId, date) => {
    completionRequestId += 1;
    const key = completionKey(habitId, date);
    const prev = get().completions[key];
    set((state) => {
      const completions = { ...state.completions };
      completions[key] = !completions[key];
      return { completions };
    });
    const dateStr = toKey(date);
    try {
      await browserApi.habits.toggleCompletion({ habitId, date: dateStr });
    } catch (error) {
      set((state) => {
        const completions = { ...state.completions };
        completions[key] = prev;
        return { completions };
      });
      throw error;
    }
  },

  setCompletion: async (habitId, date, completed) => {
    completionRequestId += 1;
    const key = completionKey(habitId, date);
    const prev = get().completions[key];
    set((state) => {
      const completions = { ...state.completions };
      completions[key] = completed;
      return { completions };
    });
    const dateStr = toKey(date);
    try {
      await browserApi.habits.setCompletion({ habitId, date: dateStr, completed });
    } catch (error) {
      set((state) => {
        const completions = { ...state.completions };
        completions[key] = prev;
        return { completions };
      });
      throw error;
    }
  },

  applyLocalCompletion: (habitId, date, completed) => {
    completionRequestId += 1;
    set((state) => {
      const completions = { ...state.completions };
      const key = `${habitId}__${date}`;
      if (completed) {
        completions[key] = true;
      } else {
        delete completions[key];
      }
      return { completions };
    });
  },

  refreshCompletions: async () => {
    const requestId = ++completionRequestId;
    const { completions } = await browserApi.habits.getInitialData();
    if (requestId !== completionRequestId) return;
    set({ completions: buildCompletionMap(completions) });
  },

  isCompleted: (habitId, date) => {
    return !!get().completions[completionKey(habitId, date)];
  },

  saveNotes: async (habitId, notes) => {
    const prev = get().habits.find((h) => h.id === habitId);
    set((state) => ({
      habits: state.habits.map((h) =>
        h.id === habitId ? { ...h, notes } : h
      ),
    }));
    try {
      await browserApi.habits.saveNotes(habitId, notes);
    } catch (error) {
      if (prev) {
        set((state) => ({
          habits: state.habits.map((h) =>
            h.id === habitId ? prev : h
          ),
        }));
      }
      throw error;
    }
  },
}));
