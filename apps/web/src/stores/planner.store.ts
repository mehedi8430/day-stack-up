"use client";

import { addDays, parseISO } from "date-fns";
import { create } from "zustand";
import { browserApi } from "@/lib/api/browser";
import { getWeek, shiftWeek, toKey } from "@/lib/date";
import type {
  PlannerPriority,
  PlannerStatus,
  PlannerTask,
  PlannerTaskPatch,
} from "@/lib/planner-types";

function toErrorResult(error: unknown): { error: string } {
  return {
    error: error instanceof Error ? error.message : "Request failed.",
  };
}

function genId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function nextPosition(tasks: PlannerTask[], date: string): number {
  return tasks.filter((task) => task.date === date).length;
}

function weekStartOf(date: string): string {
  return toKey(getWeek(parseISO(`${date}T12:00:00`)).start);
}

let weekRequestId = 0;

interface NewPlannerTaskInput {
  title: string;
  date: string;
  startTime?: string;
  priority: PlannerPriority;
  notes?: string;
}

interface PlannerTaskUpdates {
  title?: string;
  startTime?: string | null;
  durationMinutes?: number | null;
  priority?: PlannerPriority;
  status?: PlannerStatus;
  notes?: string | null;
}

interface PlannerState {
  tasks: PlannerTask[];
  loadedWeekStart: string | null;
  isLoading: boolean;
  initialized: boolean;
  selectedDate: string;
  today: string;
  editingTaskId: string | null;
  deletingTaskId: string | null;
  initialize: (
    tasks: PlannerTask[],
    weekStart: string,
    selectedDate: string,
    today: string
  ) => void;
  reset: () => void;
  loadWeek: (weekStart: string) => Promise<void>;
  selectDate: (date: string) => Promise<void>;
  changeDay: (offset: number) => Promise<void>;
  changeWeek: (offset: number) => Promise<void>;
  goToToday: () => Promise<void>;
  openEditTask: (id: string) => void;
  closeEditTask: () => void;
  requestDeleteTask: (id: string) => void;
  closeDeleteTask: () => void;
  createTask: (data: NewPlannerTaskInput) => Promise<void>;
  updateTask: (id: string, updates: PlannerTaskUpdates) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  moveTaskToDate: (id: string, date: string) => Promise<void>;
  moveTaskToNextDay: (id: string) => Promise<void>;
  moveTaskToYesterday: (id: string) => Promise<void>;
  reorderTasks: (ids: string[]) => Promise<void>;
  setTaskStatus: (id: string, status: PlannerStatus) => Promise<void>;
  applyTaskUpdates: (updates: PlannerTaskPatch[]) => void;
}

export const usePlannerStore = create<PlannerState>()((set, get) => ({
  tasks: [],
  loadedWeekStart: null,
  isLoading: false,
  initialized: false,
  selectedDate: "",
  today: "",
  editingTaskId: null,
  deletingTaskId: null,

  initialize: (tasks, weekStart, selectedDate, today) => {
    weekRequestId += 1;
    set({
      tasks,
      loadedWeekStart: weekStart,
      isLoading: false,
      initialized: true,
      selectedDate,
      today,
      editingTaskId: null,
      deletingTaskId: null,
    });
  },

  reset: () => {
    weekRequestId += 1;
    set({
      tasks: [],
      loadedWeekStart: null,
      isLoading: false,
      initialized: false,
      selectedDate: "",
      today: "",
      editingTaskId: null,
      deletingTaskId: null,
    });
  },

  loadWeek: async (weekStart) => {
    const requestId = ++weekRequestId;
    set({ isLoading: true });
    const week = getWeek(parseISO(`${weekStart}T12:00:00`));
    const start = toKey(week.start);
    const end = toKey(week.end);
    try {
      const { tasks } = await browserApi.planner.getTasks(start, end);
      if (requestId !== weekRequestId) return;
      set({ tasks, loadedWeekStart: start });
    } catch (error) {
      if (requestId === weekRequestId) {
        set({ tasks: [], loadedWeekStart: start });
      }
      throw error;
    } finally {
      if (requestId === weekRequestId) {
        set({ isLoading: false });
      }
    }
  },

  selectDate: async (date) => {
    set({ selectedDate: date });
    const targetWeekStart = weekStartOf(date);
    if (targetWeekStart !== get().loadedWeekStart) {
      await get().loadWeek(targetWeekStart);
    }
  },

  changeDay: async (offset) => {
    const nextDate = toKey(
      addDays(parseISO(`${get().selectedDate}T12:00:00`), offset)
    );
    await get().selectDate(nextDate);
  },

  changeWeek: async (offset) => {
    const nextDate = toKey(
      shiftWeek(parseISO(`${get().selectedDate}T12:00:00`), offset)
    );
    await get().selectDate(nextDate);
  },

  goToToday: async () => {
    await get().selectDate(get().today);
  },

  openEditTask: (id) => set({ editingTaskId: id }),
  closeEditTask: () => set({ editingTaskId: null }),
  requestDeleteTask: (id) => set({ deletingTaskId: id }),
  closeDeleteTask: () => set({ deletingTaskId: null }),

  createTask: async (data) => {
    const tempId = genId();
    const now = new Date().toISOString();
    const newTask: PlannerTask = {
      id: tempId,
      userId: "",
      title: data.title.trim(),
      date: data.date,
      startTime: data.startTime || null,
      durationMinutes: null,
      priority: data.priority,
      status: "planned",
      notes: data.notes?.trim() || null,
      position: nextPosition(get().tasks, data.date),
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({ tasks: [...state.tasks, newTask] }));

    try {
      const result = await browserApi.planner.createTask(data).catch(toErrorResult);
      if ("error" in result) throw new Error(result.error);
      set((state) => ({
        tasks: state.tasks.map((task) =>
          task.id === tempId ? result.task : task
        ),
      }));
    } catch (error) {
      set((state) => ({
        tasks: state.tasks.filter((task) => task.id !== tempId),
      }));
      throw error;
    }
  },

  updateTask: async (id, updates) => {
    const previous = get().tasks;
    set((state) => ({
      tasks: state.tasks.map((task) =>
        task.id === id ? { ...task, ...updates } : task
      ),
    }));

    try {
      const result = await browserApi.planner
        .updateTask(id, updates)
        .catch(toErrorResult);
      if ("error" in result) throw new Error(result.error);
      set((state) => ({
        tasks: state.tasks.map((task) =>
          task.id === id ? result.task : task
        ),
      }));
    } catch (error) {
      set({ tasks: previous });
      throw error;
    }
  },

  deleteTask: async (id) => {
    const previous = get().tasks;
    set((state) => ({
      tasks: state.tasks.filter((task) => task.id !== id),
      editingTaskId: state.editingTaskId === id ? null : state.editingTaskId,
      deletingTaskId: state.deletingTaskId === id ? null : state.deletingTaskId,
    }));

    try {
      const result = await browserApi.planner.deleteTask(id).catch(toErrorResult);
      if (result.error) throw new Error(result.error);
    } catch (error) {
      set({ tasks: previous });
      throw error;
    }
  },

  moveTaskToDate: async (id, date) => {
    const previous = get().tasks;
    const position = get().tasks.filter(
      (task) => task.date === date && task.id !== id
    ).length;
    set((state) => ({
      tasks: state.tasks.map((task) =>
        task.id === id
          ? { ...task, date, status: "planned", position }
          : task
      ),
    }));

    try {
      const result = await browserApi.planner
        .moveTask(id, { date })
        .catch(toErrorResult);
      if ("error" in result) throw new Error(result.error);
      set((state) => ({
        tasks: state.tasks.map((task) =>
          task.id === id ? result.task : task
        ),
      }));
    } catch (error) {
      set({ tasks: previous });
      throw error;
    }
  },

  moveTaskToNextDay: async (id) => {
    const task = get().tasks.find((item) => item.id === id);
    if (!task) return;
    const nextDate = toKey(
      addDays(parseISO(`${task.date}T12:00:00`), 1)
    );
    await get().moveTaskToDate(id, nextDate);
  },

  moveTaskToYesterday: async (id) => {
    const task = get().tasks.find((item) => item.id === id);
    if (!task) return;
    const previousDate = toKey(
      addDays(parseISO(`${task.date}T12:00:00`), -1)
    );
    await get().moveTaskToDate(id, previousDate);
  },

  reorderTasks: async (ids) => {
    const previous = get().tasks;
    const positions = new Map(ids.map((id, index) => [id, index]));
    set((state) => ({
      tasks: state.tasks.map((task) => {
        const position = positions.get(task.id);
        return position === undefined ? task : { ...task, position };
      }),
    }));

    try {
      const result = await browserApi.planner.reorderTasks(ids).catch(toErrorResult);
      if ("error" in result) throw new Error(result.error);
    } catch (error) {
      set({ tasks: previous });
      throw error;
    }
  },

  setTaskStatus: async (id, status) => {
    await get().updateTask(id, { status });
  },

  applyTaskUpdates: (updates) => {
    if (updates.length === 0) return;
    const byId = new Map(updates.map((update) => [update.id, update]));
    set((state) => ({
      tasks: state.tasks.map((task) => {
        const update = byId.get(task.id);
        return update ? { ...task, ...update } : task;
      }),
    }));
  },
}));
