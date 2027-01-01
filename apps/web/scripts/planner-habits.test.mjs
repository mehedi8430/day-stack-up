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

const { getHabitOptionsForTask } = await import(
  "../src/lib/planner-utils.ts"
);
const { isHabitActive } = await import("../src/lib/types.ts");

test("active and archived habit options behave as expected", () => {
  const active = { id: "a", archivedOn: null };
  const archived = { id: "b", archivedOn: "2026-10-17" };

  assert.equal(isHabitActive(active), true);
  assert.equal(isHabitActive(archived), false);
  assert.deepEqual(
    getHabitOptionsForTask([active, archived], null).map((h) => h.id),
    ["a"],
  );
  assert.deepEqual(
    getHabitOptionsForTask([active, archived], "b").map((h) => h.id),
    ["a", "b"],
  );
  assert.deepEqual(
    getHabitOptionsForTask([active, archived], "a").map((h) => h.id),
    ["a"],
  );
});
