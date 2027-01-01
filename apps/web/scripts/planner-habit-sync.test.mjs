import assert from "node:assert/strict";
import path from "node:path";
import { registerHooks } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import { test } from "node:test";

const ROOT = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..");

let serverCompletions = [];
let browserApiCalls = [];

globalThis.__plannerHabitSyncBrowserApi = {
  planner: {
    updateTask: async (id, updates) => {
      browserApiCalls.push({ method: "updateTask", id, updates });
      const task = currentTasks.find((item) => item.id === id);
      return { task: { ...task, ...updates } };
    },
    moveTask: async (id, input) => {
      browserApiCalls.push({ method: "moveTask", id, input });
      const task = currentTasks.find((item) => item.id === id);
      return { task: { ...task, date: input.date, status: "planned" } };
    },
    deleteTask: async (id) => {
      browserApiCalls.push({ method: "deleteTask", id });
      currentTasks = currentTasks.filter((item) => item.id !== id);
      return { success: true };
    },
  },
  habits: {
    getInitialData: async () => {
      browserApiCalls.push({ method: "getInitialData" });
      return {
        user: { id: "user-1" },
        habits: [],
        completions: serverCompletions,
        schedules: [],
      };
    },
  },
};

let currentTasks = [];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/lib/api/browser") {
      return {
        url: "data:text/javascript,export const browserApi = globalThis.__plannerHabitSyncBrowserApi;",
        shortCircuit: true,
      };
    }
    if (specifier.startsWith("@/")) {
      const target = path.join(ROOT, "src", specifier.slice(2));
      return { url: `${pathToFileURL(target).href}.ts`, shortCircuit: true };
    }
    if (
      specifier.startsWith(".") &&
      context.parentURL?.startsWith("file:") &&
      !path.extname(new URL(specifier, context.parentURL).pathname)
    ) {
      const target = new URL(specifier, context.parentURL);
      return { url: `${target.href}.ts`, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const { useHabitStore } = await import("../src/stores/habit.store.ts");
const { usePlannerStore } = await import("../src/stores/planner.store.ts");

function task(overrides = {}) {
  return {
    id: "task-1",
    userId: "user-1",
    title: "Read",
    date: "2027-01-01",
    startTime: null,
    durationMinutes: null,
    priority: "medium",
    status: "planned",
    notes: null,
    position: 0,
    habitId: "habit-1",
    isDeepWork: false,
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function habit() {
  return {
    id: "habit-1",
    name: "Read",
    goal: "",
    notes: null,
    category: "mind",
    order: 0,
    createdAt: "2027-01-01T00:00:00.000Z",
    weeklyTarget: 7,
    archivedOn: null,
  };
}

function reset(tasks) {
  currentTasks = tasks;
  serverCompletions = [];
  browserApiCalls = [];
  useHabitStore.getState().initialize([habit()], []);
  usePlannerStore.getState().initialize(
    tasks,
    "2026-12-26",
    "2027-01-01",
    "2027-01-01",
  );
}

test("marking a linked planner task done completes the habit immediately", async () => {
  reset([task()]);

  await usePlannerStore.getState().setTaskStatus("task-1", "done");

  assert.equal(
    useHabitStore.getState().completions["habit-1__2027-01-01"],
    true,
  );
});

test("un-doing a linked planner task reconciles the habit completion with the server", async () => {
  reset([task({ status: "done" })]);
  useHabitStore.getState().applyLocalCompletion("habit-1", "2027-01-01", true);
  serverCompletions = [];

  await usePlannerStore.getState().setTaskStatus("task-1", "planned");

  assert.equal(
    Boolean(useHabitStore.getState().completions["habit-1__2027-01-01"]),
    false,
  );
});

test("un-doing a task keeps a manual completion reported by the server", async () => {
  reset([task({ status: "done" })]);
  useHabitStore.getState().applyLocalCompletion("habit-1", "2027-01-01", true);
  serverCompletions = [
    { habit_id: "habit-1", date: "2027-01-01", completed: true },
  ];

  await usePlannerStore.getState().setTaskStatus("task-1", "planned");

  assert.equal(
    useHabitStore.getState().completions["habit-1__2027-01-01"],
    true,
  );
});

test("un-doing one of two done linked tasks keeps the habit completion", async () => {
  reset([
    task({ status: "done" }),
    task({ id: "task-2", status: "done" }),
  ]);
  useHabitStore.getState().applyLocalCompletion("habit-1", "2027-01-01", true);

  await usePlannerStore.getState().setTaskStatus("task-1", "planned");

  assert.equal(
    useHabitStore.getState().completions["habit-1__2027-01-01"],
    true,
  );
  assert.equal(
    browserApiCalls.some((call) => call.method === "getInitialData"),
    false,
  );
});

test("moving a done linked task removes the old link without linking the destination", async () => {
  reset([task({ status: "done" })]);
  useHabitStore.getState().applyLocalCompletion("habit-1", "2027-01-01", true);
  serverCompletions = [];

  await usePlannerStore.getState().moveTaskToNextDay("task-1");

  assert.equal(
    Boolean(useHabitStore.getState().completions["habit-1__2027-01-01"]),
    false,
  );
  assert.equal(
    Boolean(useHabitStore.getState().completions["habit-1__2027-01-02"]),
    false,
  );
});

test("deleting a done linked task is blocked and preserves the completion", async () => {
  reset([task({ status: "done" })]);
  useHabitStore.getState().applyLocalCompletion("habit-1", "2027-01-01", true);
  serverCompletions = [];

  usePlannerStore.getState().requestDeleteTask("task-1");
  assert.equal(usePlannerStore.getState().deletingTaskId, null);

  await usePlannerStore.getState().deleteTask("task-1");

  assert.equal(
    useHabitStore.getState().completions["habit-1__2027-01-01"],
    true,
  );
  assert.equal(
    browserApiCalls.some((call) => call.method === "deleteTask"),
    false,
  );
});

test("re-linking a done task moves the completion to the new habit", async () => {
  reset([task({ status: "done" })]);
  useHabitStore.getState().applyLocalCompletion("habit-1", "2027-01-01", true);
  serverCompletions = [
    { habit_id: "habit-2", date: "2027-01-01", completed: true },
  ];

  await usePlannerStore
    .getState()
    .updateTask("task-1", { habitId: "habit-2" });

  assert.equal(
    Boolean(useHabitStore.getState().completions["habit-1__2027-01-01"]),
    false,
  );
  assert.equal(
    useHabitStore.getState().completions["habit-2__2027-01-01"],
    true,
  );
});

test("applying a task status patch to done completes the linked habit", async () => {
  reset([task()]);

  usePlannerStore
    .getState()
    .applyTaskUpdates([{ id: "task-1", status: "done" }]);

  assert.equal(
    useHabitStore.getState().completions["habit-1__2027-01-01"],
    true,
  );
});
