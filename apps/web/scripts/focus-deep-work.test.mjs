import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const webRoot = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..");

let focusApi = {};
let taskUpdates = [];
const startSessionCalls = [];

globalThis.__focusBrowserStub = {
  focus: new Proxy(
    {},
    {
      get(_target, prop) {
        return (...args) => {
          if (typeof focusApi[prop] !== "function") {
            throw new Error(`Unexpected browserApi.focus.${String(prop)} call`);
          }
          return focusApi[prop](...args);
        };
      },
    },
  ),
};

globalThis.__focusPlannerStub = {
  getState: () => ({
    applyTaskUpdates: (updates) => {
      taskUpdates.push(updates);
    },
  }),
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/lib/api/browser") {
      return {
        url: "data:text/javascript,export const browserApi = globalThis.__focusBrowserStub;",
        shortCircuit: true,
      };
    }
    if (specifier === "@/stores/planner.store") {
      return {
        url: "data:text/javascript,export const usePlannerStore = globalThis.__focusPlannerStub;",
        shortCircuit: true,
      };
    }
    if (specifier === "@/lib/notifications") {
      return {
        url: "data:text/javascript," +
          "export const didPomodoroFocusComplete = () => false;" +
          "export const showPomodoroCompletion = () => {};",
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { useFocusStore } = await import("../src/stores/focus.store.ts");

function session(taskId, status = "running") {
  return {
    id: `session-${taskId}`,
    userId: "user-1",
    taskId,
    taskTitle: `Task ${taskId}`,
    taskDate: "2027-01-01",
    taskStatus: "planned",
    status,
    startedAt: "2027-01-01T00:00:00.000Z",
    segmentStartedAt: status === "running" ? "2027-01-01T00:00:00.000Z" : null,
    endedAt: null,
    accumulatedSeconds: 0,
    reportedSeconds: 0,
    pomodoroEnabled: false,
    pomodoroPhase: null,
    pomodoroPhaseEndsAt: null,
    pomodoroRemainingSeconds: null,
    pomodoroFocusMinutes: 25,
    pomodoroShortBreakMinutes: 5,
    pomodoroLongBreakMinutes: 15,
    pomodoroCompletedCount: 0,
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
  };
}

function resetFocusStore() {
  taskUpdates = [];
  startSessionCalls.length = 0;
  useFocusStore.getState().reset();
}

test("deep work task focus starts the session and opens the Pomodoro dialog", async () => {
  resetFocusStore();
  focusApi = {
    startSession: async (taskId) => {
      startSessionCalls.push(taskId);
      return {
        session: session(taskId),
        taskUpdates: [{ id: taskId }],
      };
    },
  };

  await useFocusStore
    .getState()
    .requestStart("task-deep", { openPomodoro: true });

  assert.deepEqual(startSessionCalls, ["task-deep"]);
  assert.equal(useFocusStore.getState().activeSession?.taskId, "task-deep");
  assert.equal(useFocusStore.getState().pomodoroDialogOpen, true);
  assert.equal(taskUpdates.length, 1);
});

test("normal task focus opens the count-up timer without the Pomodoro dialog", async () => {
  resetFocusStore();
  focusApi = {
    startSession: async (taskId) => ({
      session: session(taskId),
      taskUpdates: [],
    }),
  };

  await useFocusStore
    .getState()
    .requestStart("task-normal", { openPomodoro: false });

  assert.equal(useFocusStore.getState().activeSession?.taskId, "task-normal");
  assert.equal(useFocusStore.getState().pomodoroDialogOpen, false);
});

test("confirming a focus switch opens the Pomodoro dialog for a deep work task", async () => {
  resetFocusStore();
  focusApi = {
    startSession: async (taskId) => {
      startSessionCalls.push(taskId);
      return { session: session(taskId), taskUpdates: [] };
    },
  };
  useFocusStore.getState().initialize(session("task-current"));

  await useFocusStore
    .getState()
    .requestStart("task-deep", { openPomodoro: true });

  assert.equal(startSessionCalls.length, 0);
  assert.equal(useFocusStore.getState().pendingSwitchTaskId, "task-deep");
  assert.equal(useFocusStore.getState().pomodoroDialogOpen, false);

  await useFocusStore.getState().confirmSwitch();

  assert.deepEqual(startSessionCalls, ["task-deep"]);
  assert.equal(useFocusStore.getState().activeSession?.taskId, "task-deep");
  assert.equal(useFocusStore.getState().pendingSwitchTaskId, null);
  assert.equal(useFocusStore.getState().pomodoroDialogOpen, true);
});

test("a failed focus start does not open the Pomodoro dialog", async () => {
  resetFocusStore();
  focusApi = {
    startSession: async () => {
      throw new Error("Could not start focus");
    },
  };

  await assert.rejects(
    useFocusStore
      .getState()
      .requestStart("task-deep", { openPomodoro: true }),
    /Could not start focus/,
  );

  assert.equal(useFocusStore.getState().pomodoroDialogOpen, false);
  assert.equal(useFocusStore.getState().isMutating, false);
});

test("planner Focus button requests the Pomodoro dialog for deep work tasks", async () => {
  const source = await readFile(
    path.join(
      webRoot,
      "src/app/planner/_components/task-focus-controls.tsx",
    ),
    "utf8",
  );
  assert.match(
    source,
    /requestStart\(task\.id,\s*\{\s*openPomodoro:\s*task\.isDeepWork\s*\}\)/,
  );
});
