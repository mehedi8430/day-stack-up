import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { it, test } from "node:test";

const baseUrl = process.env.API_BASE_URL;
const apiTest = process.env.API_E2E === '1' && baseUrl ? it : it.skip;
const webRoot = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..");

const migratedHabitSurfaces = [
  "src/app/page.tsx",
  "src/app/calendar/page.tsx",
  "src/app/habits/page.tsx",
  "src/app/analytics/page.tsx",
  "src/app/_components/home-dashboard.tsx",
  "src/app/calendar/_components/greeting.tsx",
  "src/app/calendar/_components/calendar-grid.tsx",
  "src/app/analytics/_components/analytics.tsx",
  "src/stores/habit.store.ts",
];

test("migrated habit surfaces no longer import habit server actions", async () => {
  for (const file of migratedHabitSurfaces) {
    const source = await readFile(path.join(webRoot, file), "utf8");
    assert.doesNotMatch(
      source,
      /@\/app\/actions\/habit\.actions/,
      `${file} still imports habit actions`,
    );
  }
});

test("layout and global timer no longer import focus server actions", async () => {
  for (const file of [
    "src/app/layout.tsx",
    "src/components/global-focus-timer.tsx",
  ]) {
    const source = await readFile(path.join(webRoot, file), "utf8");
    assert.doesNotMatch(
      source,
      /@\/app\/actions\/focus\.actions/,
      `${file} still imports focus actions`,
    );
  }
});

apiTest('GET /habits/initial-data requires a bearer token', async () => {
  const response = await fetch(`${baseUrl}/habits/initial-data`);
  assert.equal(response.status, 401);
});

apiTest('GET /habits/initial-data returns the client data shape', async (context) => {
  const token = process.env.API_TEST_ACCESS_TOKEN;
  if (!token) {
    context.skip('set API_TEST_ACCESS_TOKEN to run authenticated contract checks');
    return;
  }

  const response = await fetch(`${baseUrl}/habits/initial-data`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(response.status, 200);

  const { data: body } = await response.json();
  assert.ok(Array.isArray(body.habits));
  assert.ok(Array.isArray(body.completions));
  assert.ok(Array.isArray(body.schedules));

  const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
  for (const habit of body.habits) {
    assert.ok(
      habit.archivedOn === null ||
        (typeof habit.archivedOn === 'string' && dateOnly.test(habit.archivedOn)),
    );
  }
  for (const completion of body.completions) {
    assert.match(completion.date, dateOnly);
    assert.equal(typeof completion.completed, "boolean");
    assert.equal(typeof completion.habit_id, "string");
  }
  for (const schedule of body.schedules) {
    assert.match(schedule.starts_on, dateOnly);
    assert.equal(typeof schedule.weekly_target, "number");
    assert.equal(typeof schedule.habit_id, "string");
  }
});

apiTest('POST /habits rejects an invalid weekly target', async (context) => {
  const token = process.env.API_TEST_ACCESS_TOKEN;
  if (!token) {
    context.skip('set API_TEST_ACCESS_TOKEN to run authenticated contract checks');
    return;
  }

  const response = await fetch(`${baseUrl}/habits`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Read',
      category: 'health',
      goal: '',
      weeklyTarget: 8,
    }),
  });

  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(JSON.stringify(body), /Weekly target must be between 1 and 7 days/);
});
