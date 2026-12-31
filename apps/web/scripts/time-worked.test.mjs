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

const { getMonthDays, getWeekDays } = await import("../src/lib/date.ts");
const {
  buildTimeWorkedData,
  getActualDeepWorkMinutes,
  getDeepWorkPercent,
  TIME_WORKED_TRAILING_WEEKS,
} = await import("../src/lib/time-worked.ts");

function task(date, durationMinutes, status = "done", isDeepWork = false) {
  return { date, durationMinutes, status, isDeepWork };
}

test("counts only deep work task minutes for a date", () => {
  const tasks = [
    task("2026-11-02", 60, "done", true),
    task("2026-11-02", 30, "planned", true),
    task("2026-11-02", 45, "done"),
    task("2026-11-02", null, "done", true),
    task("2026-11-03", 90, "done", true),
  ];
  assert.equal(getActualDeepWorkMinutes(tasks, "2026-11-02"), 90);
  assert.equal(getActualDeepWorkMinutes(tasks, "2026-11-04"), 0);
});

test("computes deep work share with a zero-safe fallback", () => {
  assert.equal(getDeepWorkPercent(90, 150), 60);
  assert.equal(getDeepWorkPercent(0, 0), 0);
});

test("month view defaults to weekly points", () => {
  const days = getMonthDays(2026, 10);
  const points = buildTimeWorkedData({
    view: "month",
    yearCursor: 2026,
    days,
    tasks: [],
  });

  assert.ok(points.length > 0);
  assert.ok(points.every((point) => point.week && point.date === undefined));
  assert.ok(points.every((point) => point.hours === 0 && point.mins === 0));
});

test("month view can build daily points", () => {
  const days = getMonthDays(2026, 10);
  const points = buildTimeWorkedData({
    view: "month",
    yearCursor: 2026,
    days,
    monthGranularity: "day",
    tasks: [
      task("2026-11-02", 45),
      task("2026-11-02", 45, "in_progress"),
      task("2026-11-02", 30, "planned"),
      task("2026-11-03", null),
    ],
  });

  assert.equal(points.length, days.length);
  assert.equal(points[1].date, "Mon 2");
  assert.equal(points[1].full, "Nov 2");
  assert.equal(points[1].mins, 120);
  assert.equal(points[1].hours, 2);
  assert.equal(points[2].mins, 0);
});

test("counts recorded task minutes regardless of task status", () => {
  const days = getMonthDays(2026, 10);
  const points = buildTimeWorkedData({
    view: "month",
    yearCursor: 2026,
    days,
    monthGranularity: "day",
    tasks: [
      task("2026-11-02", 60, "planned"),
      task("2026-11-02", 30, "skipped"),
    ],
  });

  assert.equal(points[1].mins, 90);
});

test("week view builds daily points regardless of month granularity", () => {
  const days = getWeekDays(new Date(2026, 10, 11));
  const points = buildTimeWorkedData({
    view: "week",
    yearCursor: 2026,
    days,
    monthGranularity: "week",
    tasks: [task("2026-11-11", 30)],
  });

  assert.equal(points.length, 7);
  assert.ok(points.every((point) => point.date && point.week === undefined));
  assert.equal(points[4].mins, 30);
});

test("week view builds the last 52 Saturday-start weeks ending with the selected week", () => {
  const days = getWeekDays(new Date(2026, 10, 11));
  const points = buildTimeWorkedData({
    view: "week",
    yearCursor: 2026,
    days,
    weekGranularity: "week",
    tasks: [
      task("2025-11-14", 100),
      task("2025-11-15", 45),
      task("2025-11-21", 10),
      task("2026-11-07", 30),
      task("2026-11-11", 90),
      task("2026-11-13", 15),
      task("2026-11-14", 60),
    ],
  });

  assert.equal(points.length, TIME_WORKED_TRAILING_WEEKS);
  assert.ok(
    points.every(
      (point) => point.week && point.date === undefined && point.month === undefined,
    ),
  );
  assert.equal(points[0].week, "Nov 15");
  assert.equal(points[0].full, "Nov 15–Nov 21, 2025");
  assert.equal(points[0].mins, 55);
  assert.equal(points[6].full, "Dec 27, 2025–Jan 2, 2026");
  assert.equal(points[51].week, "Nov 7");
  assert.equal(points[51].full, "Nov 7–Nov 13, 2026");
  assert.equal(points[51].mins, 135);
  assert.equal(points[51].hours, 2.3);
  assert.equal(
    points.reduce((sum, point) => sum + point.mins, 0),
    190,
    "weeks only count tasks inside the trailing 52-week window",
  );
});

test("year view builds one point per month", () => {
  const points = buildTimeWorkedData({
    view: "year",
    yearCursor: 2026,
    days: [],
    tasks: [task("2026-01-15", 120)],
  });

  assert.equal(points.length, 12);
  assert.equal(points[0].month, "Jan");
  assert.equal(points[0].full, "January 2026");
  assert.equal(points[0].hours, 2);
});

test("year view can build one point per Saturday-start week", () => {
  const points = buildTimeWorkedData({
    view: "year",
    yearCursor: 2026,
    yearGranularity: "week",
    days: [],
    tasks: [
      task("2026-01-01", 30),
      task("2026-01-03", 60),
      task("2026-01-15", 90),
      task("2025-12-31", 120),
    ],
  });

  // 2026 starts on a Thursday, so the first bucket holds Jan 1-2.
  assert.equal(points.length, 53);
  assert.ok(points.every((point) => point.week && point.month === undefined));
  assert.equal(points[0].week, "Jan 1");
  assert.equal(points[0].hours, 0.5);
  assert.equal(points[1].week, "Jan 3");
  assert.equal(points[1].hours, 1);
  assert.equal(
    points.reduce((sum, point) => sum + point.mins, 0),
    180,
    "weeks only count days inside the selected year",
  );
});
