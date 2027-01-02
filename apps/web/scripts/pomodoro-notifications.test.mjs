import assert from "node:assert/strict";
import path from "node:path";
import { registerHooks } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
import { test } from "node:test";

const ROOT = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith("@/")) {
      return nextResolve(specifier, context);
    }
    const target = path.join(ROOT, "src", specifier.slice(2));
    return { url: `${pathToFileURL(target).href}.ts`, shortCircuit: true };
  },
});

const { didPomodoroFocusComplete } =
  await import("../src/lib/notifications.ts");

function session(overrides = {}) {
  return {
    id: "session-1",
    pomodoroEnabled: true,
    pomodoroPhase: "focus",
    pomodoroCompletedCount: 0,
    ...overrides,
  };
}

test("detects a completed Pomodoro focus phase", () => {
  assert.equal(
    didPomodoroFocusComplete(
      session(),
      session({
        pomodoroPhase: "short_break",
        pomodoroCompletedCount: 1,
      }),
    ),
    true,
  );
});

test("detects a long break completion", () => {
  assert.equal(
    didPomodoroFocusComplete(
      session({ pomodoroCompletedCount: 3 }),
      session({
        pomodoroPhase: "long_break",
        pomodoroCompletedCount: 4,
      }),
    ),
    true,
  );
});

test("does not replay when state stays in break or count does not rise", () => {
  assert.equal(
    didPomodoroFocusComplete(
      session({
        pomodoroPhase: "short_break",
        pomodoroCompletedCount: 1,
      }),
      session({
        pomodoroPhase: "short_break",
        pomodoroCompletedCount: 1,
      }),
    ),
    false,
  );
  assert.equal(
    didPomodoroFocusComplete(
      session(),
      session({
        pomodoroPhase: "focus",
        pomodoroCompletedCount: 1,
      }),
    ),
    false,
  );
});
