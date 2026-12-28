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

const {
  clampTimerBarPosition,
  parseTimerBarCollapsed,
  parseTimerBarPosition,
} = await import("../src/lib/timer-bar-position.ts");

const viewport = { width: 1024, height: 768 };
const bar = { width: 320, height: 140 };

test("a dragged bar is kept fully inside the viewport", () => {
  assert.deepEqual(
    clampTimerBarPosition({ x: 900, y: 700 }, viewport, bar),
    { x: 696, y: 620 },
  );
});

test("a bar dragged past the top or left edge is pulled back to the margin", () => {
  assert.deepEqual(
    clampTimerBarPosition({ x: -50, y: -10 }, viewport, bar),
    { x: 8, y: 8 },
  );
});

test("a bar already inside the viewport keeps its position", () => {
  assert.deepEqual(
    clampTimerBarPosition({ x: 100, y: 100 }, viewport, bar),
    { x: 100, y: 100 },
  );
});

test("a viewport smaller than the bar still uses the margin", () => {
  assert.deepEqual(
    clampTimerBarPosition(
      { x: 0, y: 0 },
      { width: 200, height: 100 },
      bar,
    ),
    { x: 8, y: 8 },
  );
});

test("dragged coordinates are rounded to whole pixels", () => {
  assert.deepEqual(
    clampTimerBarPosition({ x: 10.6, y: 20.4 }, viewport, bar),
    { x: 11, y: 20 },
  );
});

test("a custom margin is respected", () => {
  assert.deepEqual(
    clampTimerBarPosition({ x: -1, y: 900 }, viewport, bar, 0),
    { x: 0, y: 628 },
  );
});

test("a stored position is parsed", () => {
  assert.deepEqual(parseTimerBarPosition('{"x":120,"y":80}'), {
    x: 120,
    y: 80,
  });
});

test("extra stored fields are ignored", () => {
  assert.deepEqual(
    parseTimerBarPosition('{"x":12,"y":34,"z":"ignored"}'),
    { x: 12, y: 34 },
  );
});

test("the stored collapse preference is parsed", () => {
  assert.equal(parseTimerBarCollapsed("1"), true);
  for (const raw of [null, "", "0", "true", "yes"]) {
    assert.equal(parseTimerBarCollapsed(raw), false, `raw value: ${raw}`);
  }
});

test("missing, malformed, or incomplete stored positions are ignored", () => {
  for (const raw of [
    null,
    "",
    "not json",
    "null",
    "{}",
    '{"x":5}',
    '{"x":"5","y":10}',
    '{"x":5,"y":null}',
    '{"x":1e999,"y":0}',
  ]) {
    assert.equal(parseTimerBarPosition(raw), null, `raw value: ${raw}`);
  }
});
