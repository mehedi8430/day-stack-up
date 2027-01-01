# Habit Archive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users archive habits so they disappear from active tracking starting in the archive week while keeping all history, remain visible in past calendar weeks, and can be restored from an archived habits list.

**Architecture:** Add nullable `habits.archived_on date` storing the Saturday starting the hidden archive week. Shared progress eligibility adds an upper date bound, while existing progress helpers continue to drive calendar, home, analytics, and streaks. API adds user-scoped archive/restore endpoints returning the updated habit; web adds store actions, calendar archive/restore controls, an archived habits dialog, and active-only filtering on home, planner, milestones, and analytics counts.

**Tech Stack:** Prisma/Postgres migration, NestJS API (Vitest), Next.js 16 + React 19 + Zustand web app (Node test scripts), Zod, Tailwind/shadcn.

**Spec:** `docs/superpowers/specs/2027-01-01-habit-archive-design.md`

## Global Constraints

- Every API query and write filters by the authenticated `userId`; unknown/foreign habit id returns 404 `Habit not found.` and changes nothing.
- Archive and restore never delete or mutate completions, schedules, topics/milestones, or planner links.
- `archived_on` is a date-only Saturday computed with the same server UTC Saturday rule as weekly-target changes (`getCurrentWeekStartUtcDate`).
- No Prisma in the web app; no server actions for mutations; API is ESM with `.js` relative imports; controllers/guards/patterns stay unchanged.
- Do not edit historical migrations; add one new migration file and run `prisma generate`.
- Existing progress/analytics math must keep working for habits without `archivedOn`.
- Use existing shadcn/ui components and toast conventions; support dark mode and responsive layout.
- Run all commands from repository root.

## Review Focus

- Archiving/restoring another user's habit must return 404 and never update or leak the habit — covered by Task 2 service tests with `userId` in every `where`.
- Archiving on any day of a Sat–Fri week hides the whole archive week (including earlier days and their stored completions), while the prior week remains visible/computable — covered by Task 3 eligibility/progress tests and Task 2 UTC-week test.
- A month/last-15 range spanning the archive week admits an archived habit only for its pre-archive dates; archive-week and later cells are ineligible and render no checkbox — covered by Task 3 eligibility/range tests and Task 5 eligibility branch.
- Restoring places the habit at the end of the active order and immediately makes all stored history eligible again — covered by Task 2 restore tests and Task 3 eligibility tests.
- Editing a planner task already linked to an archived habit keeps that link and shows `(archived)`, while new task pickers exclude archived habits — covered by Task 4 `getHabitOptionsForTask` tests and Task 6 wiring.
- Analytics excludes archived habits from Active Habits count/current zero-target bars and stops streak/stability windows at the archive cutoff while preserving past periods — covered by Task 3 cutoff/stability tests and Task 7 wiring.

---

### Task 1: Schema, migration, contracts, and mapper

**Files:**
- Modify: `prisma/schema.prisma` (`Habit`)
- Create: `prisma/migrations/20270101120000_add_habit_archive/migration.sql`
- Modify: `apps/api/src/common/api-contracts.ts`
- Modify: `apps/api/src/features/habits/habits.mapper.ts`
- Modify: `apps/api/src/features/habits/habits.service.spec.ts`
- Modify: `apps/api/src/features/analytics/analytics.service.spec.ts`
- Modify: `apps/web/src/lib/types.ts`
- Modify: `apps/web/src/stores/habit.store.ts` (new habit literal only)
- Modify: `apps/web/scripts/api-habits-contract.test.mjs`

**Interfaces:**
- Produces: Prisma `Habit.archivedOn: Date | null` mapped to `archived_on date`.
- Produces: API `HabitDto.archivedOn: string | null` (`yyyy-mm-dd` or null).
- Produces: web `Habit.archivedOn: string | null`.
- Produces: `mapHabit` input includes `archivedOn: Date | null`.

- [ ] **Step 1: Write failing mapper/contract tests**

In `apps/api/src/features/habits/habits.service.spec.ts`, update existing fixtures/expectations:
- In `scopes initial data reads to the authenticated user`, add `archivedOn: null` to the mocked habit row and the expected habit object.
- In `creates a habit and its first schedule in one transaction`, add `archivedOn: null` to the `tx.habit.create` mock value and the expected habit object.

Then add:

```ts
it('maps archivedOn as a yyyy-mm-dd date key', async () => {
  const { prisma, mocks } = createPrisma();
  mocks.habit.findMany.mockResolvedValue([
    {
      id: 'habit-1',
      name: 'Read',
      goal: '',
      notes: null,
      category: 'health',
      sortOrder: 0,
      createdAt: new Date('2026-10-01T00:00:00.000Z'),
      weeklyTarget: 7,
      archivedOn: new Date('2026-10-17T00:00:00.000Z'),
    },
  ]);
  mocks.completion.findMany.mockResolvedValue([]);
  mocks.habitSchedule.findMany.mockResolvedValue([]);
  const service = new HabitsService(prisma);

  const result = await service.getInitialData(user);

  expect(result.habits[0]).toEqual(
    expect.objectContaining({ archivedOn: '2026-10-17' }),
  );
});
```

Add `archivedOn: null` to the `HabitDto` fixture in `apps/api/src/features/analytics/analytics.service.spec.ts`. In `apps/web/scripts/api-habits-contract.test.mjs`, inside the initial-data shape test, assert each habit has either null or a date string:

```js
for (const habit of body.habits) {
  assert.ok(
    habit.archivedOn === null ||
      (typeof habit.archivedOn === 'string' && dateOnly.test(habit.archivedOn)),
  );
}
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npm test --workspace @daystackup/api -- src/features/habits/habits.service.spec.ts`
Expected: FAIL — `archivedOn` is `undefined`/not in mapped output.

- [ ] **Step 3: Add schema, migration, contracts, mapper, and web type**

In `prisma/schema.prisma` on `Habit`, add:

```prisma
archivedOn   DateTime? @map("archived_on") @db.Date
```

Create `prisma/migrations/20270101120000_add_habit_archive/migration.sql`:

```sql
ALTER TABLE "habits" ADD COLUMN "archived_on" DATE;
```

Update:
- `apps/api/src/common/api-contracts.ts`: `HabitDto` adds `archivedOn: string | null;`.
- `apps/api/src/features/habits/habits.mapper.ts`: `mapHabit` input type adds `archivedOn: Date | null;` and output adds `archivedOn: habit.archivedOn ? toDateKey(habit.archivedOn) : null`.
- `apps/web/src/lib/types.ts`: `Habit` adds `archivedOn: string | null;`.
- `apps/web/src/stores/habit.store.ts`: `newHabit` literal adds `archivedOn: null`.

- [ ] **Step 4: Regenerate Prisma and run tests**

Run: `npm run prisma:generate`
Run: `npm test --workspace @daystackup/api -- src/features/habits/habits.service.spec.ts`
Expected: PASS (including updated mapper assertions).

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20270101120000_add_habit_archive/migration.sql apps/api/src/common/api-contracts.ts apps/api/src/features/habits/habits.mapper.ts apps/api/src/features/habits/habits.service.spec.ts apps/api/src/features/analytics/analytics.service.spec.ts apps/web/src/lib/types.ts apps/web/src/stores/habit.store.ts apps/web/scripts/api-habits-contract.test.mjs
git commit -m "feat: add habit archive schema and contracts"
```

---

### Task 2: Archive and restore API endpoints

**Files:**
- Modify: `apps/api/src/common/api-contracts.ts`
- Modify: `apps/api/src/features/habits/habits.service.ts`
- Modify: `apps/api/src/features/habits/habits.controller.ts`
- Modify: `apps/api/src/features/habits/habits.service.spec.ts`
- Modify: `apps/api/src/features/habits/habits.controller.spec.ts`

**Interfaces:**
- Consumes: `HabitDto.archivedOn`, `Habit.archivedOn`, `getCurrentWeekStartUtcDate`, `mapHabit`.
- Produces: `HabitResult = { success: true; habit: HabitDto }` in API contracts; `HabitsService.archiveHabit(user, id): Promise<HabitResult>`; `HabitsService.restoreHabit(user, id): Promise<HabitResult>`.
- Produces: `POST /habits/:id/archive`, `POST /habits/:id/restore`.

- [ ] **Step 1: Write failing service tests**

Extend the `tx` mock in `createPrisma()` with `habit.findFirst: vi.fn()` (and keep existing `habit.create`/`update`). Add a helper near the top:

```ts
const habitRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'habit-1',
  userId: user.id,
  name: 'Read',
  goal: '20 pages',
  notes: null,
  category: 'health',
  sortOrder: 0,
  createdAt: new Date('2026-10-01T00:00:00.000Z'),
  weeklyTarget: 7,
  archivedOn: null,
  ...overrides,
});
```

Add tests:

```ts
it('archives a habit effective from the current UTC week Saturday', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-18T12:00:00.000Z'));
  const { prisma, mocks } = createPrisma();
  mocks.habit.findFirst.mockResolvedValue(habitRow());
  mocks.habit.update.mockResolvedValue(
    habitRow({ archivedOn: new Date('2026-11-14T00:00:00.000Z') }),
  );
  const service = new HabitsService(prisma);

  const result = await service.archiveHabit(user, 'habit-1');

  expect(mocks.habit.findFirst).toHaveBeenCalledWith({
    where: { id: 'habit-1', userId: user.id },
  });
  expect(mocks.habit.update).toHaveBeenCalledWith({
    where: { id: 'habit-1', userId: user.id },
    data: { archivedOn: new Date('2026-11-14T00:00:00.000Z') },
  });
  expect(result).toEqual({
    success: true,
    habit: expect.objectContaining({ archivedOn: '2026-11-14' }),
  });
});

it('archive is idempotent for an already archived habit', async () => {
  const { prisma, mocks } = createPrisma();
  const archived = habitRow({ archivedOn: new Date('2026-11-07T00:00:00.000Z') });
  mocks.habit.findFirst.mockResolvedValue(archived);
  const service = new HabitsService(prisma);

  const result = await service.archiveHabit(user, 'habit-1');

  expect(mocks.habit.update).not.toHaveBeenCalled();
  expect(result.habit.archivedOn).toBe('2026-11-07');
});

it('rejects archiving a missing or foreign habit without updating', async () => {
  const { prisma, mocks } = createPrisma();
  mocks.habit.findFirst.mockResolvedValue(null);
  const service = new HabitsService(prisma);

  await expect(service.archiveHabit(user, 'habit-other')).rejects.toThrow(
    new NotFoundException('Habit not found.'),
  );
  expect(mocks.habit.update).not.toHaveBeenCalled();
});

it('restores a habit with archivedOn cleared and appends order', async () => {
  const { prisma, tx } = createPrisma();
  const archived = habitRow({ archivedOn: new Date('2026-11-14T00:00:00.000Z') });
  tx.habit.findFirst
    .mockResolvedValueOnce(archived)
    .mockResolvedValueOnce({ sortOrder: 4 });
  tx.habit.update.mockResolvedValue(
    habitRow({ archivedOn: null, sortOrder: 5 }),
  );
  const service = new HabitsService(prisma);

  const result = await service.restoreHabit(user, 'habit-1');

  expect(tx.habit.findFirst).toHaveBeenNthCalledWith(1, {
    where: { id: 'habit-1', userId: user.id },
  });
  expect(tx.habit.findFirst).toHaveBeenNthCalledWith(2, {
    where: { userId: user.id },
    orderBy: { sortOrder: 'desc' },
    select: { sortOrder: true },
  });
  expect(tx.habit.update).toHaveBeenCalledWith({
    where: { id: 'habit-1', userId: user.id },
    data: { archivedOn: null, sortOrder: 5 },
  });
  expect(result.habit).toEqual(
    expect.objectContaining({ archivedOn: null, order: 5 }),
  );
});

it('restore is idempotent for an active habit and rejects missing habits', async () => {
  const { prisma, tx } = createPrisma();
  tx.habit.findFirst.mockResolvedValueOnce(habitRow());
  const service = new HabitsService(prisma);

  const result = await service.restoreHabit(user, 'habit-1');
  expect(result.habit.archivedOn).toBe(null);
  expect(tx.habit.update).not.toHaveBeenCalled();

  tx.habit.findFirst.mockResolvedValueOnce(null);
  await expect(service.restoreHabit(user, 'habit-other')).rejects.toThrow(
    new NotFoundException('Habit not found.'),
  );
});
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npm test --workspace @daystackup/api -- src/features/habits/habits.service.spec.ts`
Expected: FAIL — `archiveHabit`/`restoreHabit` are not functions and `tx.habit.findFirst` is missing.

- [ ] **Step 3: Implement contracts, service methods, and controller routes**

In `apps/api/src/common/api-contracts.ts` add:

```ts
export interface HabitResult {
  success: true;
  habit: HabitDto;
}
```

In `HabitsService` import/use `HabitResult` (replace local `HabitCreateResult`), and add:

```ts
async archiveHabit(user: AuthenticatedUser, id: string): Promise<HabitResult> {
  const existing = await this.prisma.habit.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) throw new NotFoundException('Habit not found.');
  if (existing.archivedOn) return { success: true, habit: mapHabit(existing) };
  const updated = await this.prisma.habit.update({
    where: { id, userId: user.id },
    data: { archivedOn: getCurrentWeekStartUtcDate(new Date()) },
  });
  return { success: true, habit: mapHabit(updated) };
}

async restoreHabit(user: AuthenticatedUser, id: string): Promise<HabitResult> {
  return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.habit.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) throw new NotFoundException('Habit not found.');
    if (existing.archivedOn === null) {
      return { success: true, habit: mapHabit(existing) };
    }
    const lastHabit = await tx.habit.findFirst({
      where: { userId: user.id },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    const sortOrder = lastHabit ? lastHabit.sortOrder + 1 : 0;
    const updated = await tx.habit.update({
      where: { id, userId: user.id },
      data: { archivedOn: null, sortOrder },
    });
    return { success: true, habit: mapHabit(updated) };
  });
}
```

In `HabitsController`, import `HabitResult` from `../../common/api-contracts.js` alongside the existing contract imports, and add:

```ts
@Post(':id/archive')
archiveHabit(
  @CurrentUser() user: AuthenticatedUser,
  @Param('id', { schema: idSchema }) id: string,
): Promise<HabitResult> {
  return this.habitsService.archiveHabit(user, id);
}

@Post(':id/restore')
restoreHabit(
  @CurrentUser() user: AuthenticatedUser,
  @Param('id', { schema: idSchema }) id: string,
): Promise<HabitResult> {
  return this.habitsService.restoreHabit(user, id);
}
```

In `apps/api/src/features/habits/habits.controller.spec.ts`, add `archiveHabit: vi.fn()` and `restoreHabit: vi.fn()` to `createService()` mocks, and extend the delegation test:

```ts
await controller.archiveHabit(user, 'habit-1');
await controller.restoreHabit(user, 'habit-1');

expect(mocks.archiveHabit).toHaveBeenCalledWith(user, 'habit-1');
expect(mocks.restoreHabit).toHaveBeenCalledWith(user, 'habit-1');
```

- [ ] **Step 4: Run API tests to verify pass**

Run: `npm test --workspace @daystackup/api -- src/features/habits/habits.service.spec.ts src/features/habits/habits.controller.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/common/api-contracts.ts apps/api/src/features/habits/habits.service.ts apps/api/src/features/habits/habits.controller.ts apps/api/src/features/habits/habits.service.spec.ts apps/api/src/features/habits/habits.controller.spec.ts
git commit -m "feat: add habit archive and restore endpoints"
```

---

### Task 3: Web eligibility, archive cutoff, and stability history

**Files:**
- Modify: `apps/web/src/types/habit-progress-types.ts`
- Modify: `apps/web/src/lib/habit-progress.ts`
- Modify: `apps/web/src/lib/habit-analytics.ts`
- Modify: `apps/web/scripts/habit-progress.test.mjs`

**Interfaces:**
- Produces: `ProgressHabit` gains `archivedOn: string | null`.
- Produces: `isHabitEligibleOn(habit, date)` requires date `< archivedOn` when archived.
- Produces: `getLastEligibleDateForHabit(habit: Pick<ProgressHabit, "archivedOn">, today: Date): Date`.
- Produces: `computeHabitStability` accepts `archivedOn` on its habit input and anchors completed weeks at the archive week's Saturday when archived, so the archive week is excluded as the current week and the final fully eligible week remains in the trailing 12-week window.

- [ ] **Step 1: Write failing pure-helper tests**

In `apps/web/scripts/habit-progress.test.mjs`, import `getLastEligibleDateForHabit` from `habit-progress.ts`, then add:

```js
test("archived habits are eligible only before the archive week", () => {
  const archived = {
    ...baseHabit,
    createdAt: "2026-10-01T09:00:00.000Z",
    archivedOn: "2026-10-17",
  };

  assert.equal(isHabitEligibleOn(archived, ymd(Y, 10, 16)), true);
  assert.equal(isHabitEligibleOn(archived, ymd(Y, 10, 17)), false);
  assert.equal(isHabitEligibleOn(archived, ymd(Y, 10, 18)), false);
  assert.equal(isHabitEligibleOn(archived, ymd(Y, 9, 30)), false);
  assert.equal(
    isHabitEligibleInRange(archived, getWeekDays(ymd(Y, 10, 14))),
    true,
  );
  assert.equal(
    isHabitEligibleInRange(archived, getWeekDays(ymd(Y, 10, 21))),
    false,
  );
  const spanning = [...getWeekDays(ymd(Y, 10, 14)), ...getWeekDays(ymd(Y, 10, 21))];
  assert.equal(isHabitEligibleInRange(archived, spanning), true);
});

test("archived habit progress keeps past weeks and excludes the archive week", () => {
  const archived = {
    ...baseHabit,
    createdAt: "2026-01-01T09:00:00.000Z",
    archivedOn: "2026-10-17",
    weeklyTarget: 7,
  };
  const timelines = buildScheduleTimelines([
    scheduleRow("h1", "2026-01-01", 7),
  ]);
  const completions = buildCompletionMap([
    { habit_id: "h1", date: "2026-10-16", completed: true },
    { habit_id: "h1", date: "2026-10-17", completed: true },
  ]);
  const pastWeek = getWeekDays(ymd(Y, 10, 14));
  const archiveWeek = getWeekDays(ymd(Y, 10, 21));

  const pastRate = computeRangeRate([archived], timelines, completions, pastWeek);
  assert.equal(pastRate.completed, 1);
  assert.equal(pastRate.target, 7);
  assert.ok(Math.abs(pastRate.percentage - (1 / 7) * 100) < 1e-6);

  const archiveRate = computeRangeRate([archived], timelines, completions, archiveWeek);
  assert.equal(archiveRate.completed, 0);
  assert.equal(archiveRate.target, 0);
  assert.equal(archiveRate.percentage, null);

  const pastMetric = computeHabitPeriodMetric(
    archived,
    timelines,
    completions,
    getProgressPeriod("week", ymd(Y, 10, 14), ymd(Y, 10, 21)),
  );
  assert.equal(pastMetric.completed, 1);
  assert.equal(pastMetric.target, 7);
  const archiveMetric = computeHabitPeriodMetric(
    archived,
    timelines,
    completions,
    getProgressPeriod("week", ymd(Y, 10, 21), ymd(Y, 10, 21)),
  );
  assert.equal(archiveMetric.target, 0);
  assert.equal(archiveMetric.percentage, null);
});

test("archive cutoff helper returns the day before the archive week", () => {
  assert.equal(
    toKey(getLastEligibleDateForHabit({ archivedOn: "2026-10-17" }, ymd(Y, 10, 21))),
    "2026-10-16",
  );
  assert.equal(
    toKey(getLastEligibleDateForHabit({ archivedOn: null }, ymd(Y, 10, 21))),
    "2026-10-21",
  );
  assert.equal(
    toKey(getLastEligibleDateForHabit({ archivedOn: "2026-10-17" }, ymd(Y, 10, 10))),
    "2026-10-10",
  );
});

test("archived habit stability ignores weeks from the archive week onward", () => {
  const completions = {};
  for (let week = 0; week < 12; week += 1) {
    for (let day = 0; day < 4; day += 1) {
      completions[`h1__${toKey(ymd(2026, 7, 25 + week * 7 + day))}`] = true;
    }
  }
  completions["h1__2026-10-17"] = true; // archive week must not count

  const stability = computeHabitStability(
    {
      id: "h1",
      createdAt: "2026-01-01T09:00:00.000Z",
      archivedOn: "2026-10-17",
    },
    completions,
    ymd(2026, 11, 20),
  );

  assert.deepEqual(stability.weeklyCompletions, Array(12).fill(4));
  assert.equal(stability.level, "high");
});
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npm test --workspace @daystackup/web`
Expected: FAIL — archived eligibility/cutoff/stability behavior is missing in `habit-progress.test.mjs`.

- [ ] **Step 3: Implement eligibility, cutoff helper, and stability anchor**

In `apps/web/src/types/habit-progress-types.ts`, add `archivedOn: string | null;` to `ProgressHabit`.

In `apps/web/src/lib/habit-progress.ts`:
- Replace `isHabitEligibleOn` with:

```ts
export function isHabitEligibleOn(
  habit: Pick<ProgressHabit, "createdAt" | "archivedOn">,
  date: Date,
): boolean {
  const dateKey = toKey(date);
  const createdOn = habit.createdAt.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(createdOn) && dateKey < createdOn) {
    return false;
  }
  if (habit.archivedOn && dateKey >= habit.archivedOn) return false;
  return true;
}
```

- Update `isHabitEligibleInRange` `Pick` type to `Pick<ProgressHabit, "createdAt" | "archivedOn">` and `weeklyTargetForRange` `Pick` type to `Pick<ProgressHabit, "id" | "createdAt" | "weeklyTarget" | "archivedOn">` so their internal `isHabitEligibleOn` calls type-check.
- Add:

```ts
export function getLastEligibleDateForHabit(
  habit: Pick<ProgressHabit, "archivedOn">,
  today: Date,
): Date {
  const todayDay = startOfDay(today);
  const todayKey = toKey(todayDay);
  if (!habit.archivedOn || habit.archivedOn > todayKey) return todayDay;
  return subDays(new Date(`${habit.archivedOn}T12:00:00`), 1);
}
```

Import `subDays` from `date-fns` in `habit-progress.ts`.

In `apps/web/src/lib/habit-analytics.ts`:
- Keep the existing imports (`startOfDay`, `toKey`, `startOfWeek` are already imported); change the `computeHabitStability` input type to `Pick<ProgressHabit, "id" | "createdAt"> & { archivedOn?: string | null }` so existing fixtures without `archivedOn` still type-check.
- Replace the `currentWeekStart` calculation with the following. Note the anchor is the archive week's Saturday (not the last eligible Friday): the loop already excludes the anchor's week as the current week, so anchoring at `archivedOn` excludes the archive week while still including the final fully eligible week (`archivedOn - 7` through `archivedOn - 1`).

```ts
const todayDay = startOfDay(today);
const todayKey = toKey(todayDay);
const anchor =
  habit.archivedOn && todayKey >= habit.archivedOn
    ? new Date(`${habit.archivedOn}T12:00:00`)
    : todayDay;
const currentWeekStart = startOfWeek(anchor, { weekStartsOn: 6 });
```

- [ ] **Step 4: Run web tests to verify pass**

Run: `npm test --workspace @daystackup/web`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/types/habit-progress-types.ts apps/web/src/lib/habit-progress.ts apps/web/src/lib/habit-analytics.ts apps/web/scripts/habit-progress.test.mjs
git commit -m "feat(web): add habit archive eligibility and history cutoffs"
```

---

### Task 4: Web API client, store actions, and planner option helpers

**Files:**
- Modify: `apps/web/src/lib/date.ts`
- Modify: `apps/web/src/lib/types.ts`
- Modify: `apps/web/src/lib/planner-utils.ts`
- Modify: `apps/web/src/lib/api/paths.ts`
- Modify: `apps/web/src/lib/api/contracts.ts`
- Modify: `apps/web/src/lib/api/modules/habits.ts`
- Modify: `apps/web/src/stores/habit.store.ts`
- Modify: `apps/web/scripts/api-client.test.mjs`
- Modify: `apps/web/scripts/habit-progress.test.mjs`
- Create: `apps/web/scripts/planner-habits.test.mjs`

**Interfaces:**
- Produces: `apiPaths.habits.archive(id)`, `apiPaths.habits.restore(id)`.
- Produces: `HabitResult = { success: true; habit: Habit }`; client methods `archive(id): Promise<HabitResult>`, `restore(id): Promise<HabitResult>`.
- Produces: store actions `archiveHabit(id): Promise<void>`, `restoreHabit(id): Promise<void>`; `reorderHabits` leaves archived habits untouched.
- Produces: `isHabitActive(habit: Pick<Habit, "archivedOn">): boolean`; `getHabitOptionsForTask(habits: Habit[], currentHabitId: string | null): Habit[]`.
- Produces: `getCurrentWeekStartUtcDateKey(date: Date): string`.

- [ ] **Step 1: Write failing client/helper tests**

In `apps/web/scripts/api-client.test.mjs`, add to the path test:

```js
assert.equal(apiPaths.habits.archive("habit 1"), "/habits/habit%201/archive");
assert.equal(apiPaths.habits.restore("habit 1"), "/habits/habit%201/restore");
```

In the client capability test add:

```js
assert.equal(typeof client.habits.archive, "function");
assert.equal(typeof client.habits.restore, "function");
```

In `apps/web/scripts/habit-progress.test.mjs`, import `getCurrentWeekStartUtcDateKey` from `date.ts` and add:

```js
test("UTC week key formats the archive-effective Saturday", () => {
  assert.equal(
    getCurrentWeekStartUtcDateKey(new Date("2026-11-18T12:00:00.000Z")),
    "2026-11-14",
  );
  assert.equal(
    getCurrentWeekStartUtcDateKey(new Date("2026-11-14T00:00:00.000Z")),
    "2026-11-14",
  );
});
```

Create `apps/web/scripts/planner-habits.test.mjs` using the same alias-hook boilerplate as `planner-time.test.mjs`, importing `getHabitOptionsForTask` from `../src/lib/planner-utils.ts` and `isHabitActive` from `../src/lib/types.ts`, then:

```js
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
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npm test --workspace @daystackup/web`
Expected: FAIL — new paths/methods/helpers missing in `api-client.test.mjs`, `habit-progress.test.mjs`, and `planner-habits.test.mjs`.

- [ ] **Step 3: Implement helpers, paths, client, and store actions**

- `apps/web/src/lib/date.ts`: add

```ts
export function getCurrentWeekStartUtcDateKey(date: Date): string {
  return getCurrentWeekStartUtcDate(date).toISOString().slice(0, 10);
}
```

- `apps/web/src/lib/types.ts`: add

```ts
export function isHabitActive(habit: Pick<Habit, "archivedOn">): boolean {
  return habit.archivedOn === null;
}
```

- `apps/web/src/lib/planner-utils.ts`: import `type { Habit } from "./types";` and add

```ts
export function getHabitOptionsForTask(
  habits: Habit[],
  currentHabitId: string | null,
): Habit[] {
  return habits.filter(
    (habit) => habit.archivedOn === null || habit.id === currentHabitId,
  );
}
```

- `apps/web/src/lib/api/paths.ts`: under `habits`, add

```ts
archive: (id: string) => `/habits/${encodeURIComponent(id)}/archive`,
restore: (id: string) => `/habits/${encodeURIComponent(id)}/restore`,
```

- `apps/web/src/lib/api/contracts.ts`: add `export interface HabitResult { success: true; habit: Habit; }` and make `HabitCreateResult = HabitResult`.
- `apps/web/src/lib/api/modules/habits.ts`: import `HabitResult` and add:

```ts
archive: (id: string) =>
  request<HabitResult>("POST", apiPaths.habits.archive(id)),
restore: (id: string) =>
  request<HabitResult>("POST", apiPaths.habits.restore(id)),
```

- `apps/web/src/stores/habit.store.ts`:
  - import `getCurrentWeekStartUtcDateKey` alongside `toKey`; no `HabitResult` import is needed.
  - interface adds `archiveHabit(id: string): Promise<void>` and `restoreHabit(id: string): Promise<void>`.
  - `archiveHabit`: capture `const prev = get().habits;`, optimistically map the matching habit to `{ ...h, archivedOn: getCurrentWeekStartUtcDateKey(new Date()) }`; call `const result = await browserApi.habits.archive(id);` and replace the matching habit with `result.habit`; on error restore `prev` and rethrow.
  - `restoreHabit`: capture `const prev = get().habits;`, optimistically map the matching habit to `{ ...h, archivedOn: null }`; call `const result = await browserApi.habits.restore(id);` and replace the matching habit with `result.habit`; on error restore `prev` and rethrow.
  - `reorderHabits`: map only habits whose id appears in `ids`, leaving archived habits' order untouched, and keep the existing sort:

```ts
habits: state.habits
  .map((h) => {
    const index = ids.indexOf(h.id);
    return index === -1 ? h : { ...h, order: index };
  })
  .sort((a, b) => a.order - b.order),
```

- [ ] **Step 4: Run web tests to verify pass**

Run: `npm test --workspace @daystackup/web`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/date.ts apps/web/src/lib/types.ts apps/web/src/lib/planner-utils.ts apps/web/src/lib/api/paths.ts apps/web/src/lib/api/contracts.ts apps/web/src/lib/api/modules/habits.ts apps/web/src/stores/habit.store.ts apps/web/scripts/api-client.test.mjs apps/web/scripts/habit-progress.test.mjs apps/web/scripts/planner-habits.test.mjs
git commit -m "feat(web): add habit archive client, store, and option helpers"
```

---

### Task 5: Calendar archive/restore controls and archived habits list

**Files:**
- Create: `apps/web/src/app/calendar/_components/archived-habits-dialog.tsx`
- Modify: `apps/web/src/app/calendar/_components/calendar-toolbar.tsx`
- Modify: `apps/web/src/app/calendar/_components/calendar-grid.tsx`
- Modify: `apps/web/src/app/calendar/_components/calendar-table.tsx`
- Modify: `apps/web/src/app/calendar/_components/sortable-row.tsx`

**Interfaces:**
- Consumes: `useHabitStore.archiveHabit`, `restoreHabit`, `isHabitActive`, `Habit.archivedOn`, existing `ConfirmDialog`, `Dialog`, `DropdownMenu`, `toast`.
- Produces: calendar toolbar "Archived habits" button/ count opening archived list dialog; active row menu **Archive**; archived row menu **Restore** + **Delete**; archived rows non-draggable with "Archived" badge.

- [ ] **Step 1: Build the archived habits dialog**

Create `archived-habits-dialog.tsx` (`"use client"`) reading `habits`, `restoreHabit`, `deleteHabit` from `useHabitStore`. Derive `archivedHabits = habits.filter(h => !isHabitActive(h)).sort((a,b) => (b.archivedOn ?? "").localeCompare(a.archivedOn ?? "") || a.name.localeCompare(b.name))`.

Render a `Dialog` with title "Archived habits", empty state message when none, and a row per archived habit showing:
- habit name, category label/dot via `getCategory`,
- "Archived week of {format(new Date(`${habit.archivedOn}T12:00:00`), "MMM d, yyyy")}",
- Restore `Button` calling `restoreHabit(habit.id)` with success/error toasts,
- destructive Delete icon/button setting a local `toDelete` state.

Render a sibling `ConfirmDialog` for permanent delete titled "Delete habit permanently?" explaining history/completions will be removed, calling `deleteHabit(toDelete.id)` with success/error toast. Return `void`/catch errors in handlers.

- [ ] **Step 2: Wire toolbar and calendar grid**

- `calendar-toolbar.tsx`: add props `archivedCount: number; onOpenArchived: () => void;` and render an outlined button before Add Habit with the `Archive` icon from `lucide-react`, `<span className="hidden sm:inline">Archived</span>` (with `aria-label="Archived habits"`), a count badge/label when `archivedCount > 0`, and `onClick={onOpenArchived}`.
- `calendar-grid.tsx`:
  - pull `archiveHabit`, `restoreHabit` from store; add state `archivedOpen`, `toArchive`.
  - compute `activeHabits = allSortedHabits.filter(isHabitActive)` and `archivedHabits = allSortedHabits.filter(h => !isHabitActive(h))`.
  - add `handleRestore` async: try `await restoreHabit(habit.id); toast.success(...)` catch error toast.
  - pass `archivedCount={archivedHabits.length}`, `onOpenArchived={() => setArchivedOpen(true)}` to toolbar.
  - `EmptyState hasHabits={activeHabits.length > 0}`.
  - pass `onArchive={setToArchive}` and `onRestore={(h) => void handleRestore(h)}` to `CalendarTable`.
  - add Archive `ConfirmDialog` (`title="Archive habit?"`, `variant="default"`, `confirmLabel="Archive"`) explaining `<name>` keeps history, hides starting this week and stays visible in previous weeks, can be restored from Archived habits; confirm calls `archiveHabit(toArchive.id)`, closes, toasts success/error.
  - render `<ArchivedHabitsDialog open={archivedOpen} onOpenChange={setArchivedOpen} />`.

- [ ] **Step 3: Update calendar table and sortable row**

- `calendar-table.tsx`: add props `onArchive: (habit: Habit) => void` and `onRestore: (habit: Habit) => void`, pass to `SortableRow`. Compute `activeIds = habits.filter(isHabitActive).map(h => h.id)` and pass `activeIds` as `SortableContext` items. In `handleDragEnd`, ignore the event if `!activeIds.includes(active.id as string) || !activeIds.includes(over.id as string)`; otherwise compute `oldIndex`/`newIndex` against `activeIds` and call `onReorder(arrayMove(activeIds, oldIndex, newIndex))`.
- `sortable-row.tsx`:
  - accept `onArchive`/`onRestore`; import `isHabitActive` from `@/lib/types` and `Archive`/`RotateCcw` (or similar) from `lucide-react`.
  - `const archived = !isHabitActive(habit);` use `useSortable({ id: habit.id, disabled: archived })`; render the drag handle button only for active rows, and a same-width non-interactive placeholder (for example `<span className="h-4 w-4 shrink-0" aria-hidden="true" />`) for archived rows so columns stay aligned.
  - show an "Archived" badge next to the habit name when archived (a small muted pill using existing badge classes/styles). For archived rows render the habit name as static text instead of the notes-opening button so notes/edits require restore first.
  - dropdown menu:
    - archived: **Restore** (calls `onRestore(habit)`) and destructive **Delete** (`onDelete(habit)`); omit Edit/Notes/Milestones/Archive.
    - active: existing Edit, Notes, Milestones, plus **Archive** (`onArchive(habit)`), Delete.
  - cell tooltip/eligibility: when `!eligible`, show archived message when `habit.archivedOn && toKey(d) >= habit.archivedOn` ("Archived — not tracked this week or later"), otherwise keep pre-creation message.

- [ ] **Step 4: Verify compile/lint and tests**

Run: `npm run lint --workspace @daystackup/web`
Run: `npm test --workspace @daystackup/web`
Expected: PASS (no unused imports/type errors; tests pass).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/calendar/_components/archived-habits-dialog.tsx apps/web/src/app/calendar/_components/calendar-toolbar.tsx apps/web/src/app/calendar/_components/calendar-grid.tsx apps/web/src/app/calendar/_components/calendar-table.tsx apps/web/src/app/calendar/_components/sortable-row.tsx
git commit -m "feat(web): add habit archive controls and archived list"
```

---

### Task 6: Active-only filtering on home, greeting, milestones, and planner

**Files:**
- Modify: `apps/web/src/app/_components/home-dashboard.tsx`
- Modify: `apps/web/src/app/calendar/_components/greeting.tsx`
- Modify: `apps/web/src/app/habits/page.tsx`
- Modify: `apps/web/src/app/planner/_components/planner-task-management.tsx`
- Modify: `apps/web/src/app/planner/_components/edit-task-dialog.tsx`

**Interfaces:**
- Consumes: `isHabitActive`, `getHabitOptionsForTask`, `Habit.archivedOn`.
- Produces: active-only home/greeting/milestones lists and planner new-task picker; edit dialog preserves current archived habit option labeled "(archived)".

- [ ] **Step 1: Filter active habits on home, greeting, and milestones**

- `home-dashboard.tsx`: import `isHabitActive` from `@/lib/types`; compute `activeHabits = React.useMemo(() => habits.filter(isHabitActive), [habits]);` and use it for `weeklyRate`, `completedToday`, `WeeklyProgressCard habitCount`, `GettingStartedChecklist` condition, `TodayCheckIn habits`, and `HabitList habits`. Leave `WhatsNewBanner` condition unchanged.
- `greeting.tsx`: import `isHabitActive` from `@/lib/types`; compute `sourceHabits = initialized ? habits : initialHabits`; `activeHabits = sourceHabits.filter(isHabitActive)`; build `activeIds = new Set(activeHabits.map((habit) => habit.id))`. Count today completions with `initialCompletions` filtered by `activeIds.has(completion.habit_id)`; initialized path already counts only `activeHabits`. Use `activeHabits.length` for progress label.
- `habits/page.tsx`: derive `activeHabits = habits.filter(isHabitActive)` and use it for empty check, mobile cards, and desktop table.

- [ ] **Step 2: Wire planner habit options**

- `planner-task-management.tsx`: compute `activeHabits = React.useMemo(() => getHabitOptionsForTask(habits, null), [habits]);` and pass `activeHabits` to `NewTaskForm`. Keep passing all `habits` to `TaskRow`.
- `edit-task-dialog.tsx`: in `EditTaskForm`, compute `selectableHabits = getHabitOptionsForTask(habits, task.habitId)`. Initialize `habitId` to `task.habitId && selectableHabits.some(h => h.id === task.habitId) ? task.habitId : ""`. Render `selectableHabits` options with label `${habit.name}${habit.archivedOn ? " (archived)" : ""}`.

- [ ] **Step 3: Verify web tests and lint**

Run: `npm test --workspace @daystackup/web`
Run: `npm run lint --workspace @daystackup/web`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/_components/home-dashboard.tsx apps/web/src/app/calendar/_components/greeting.tsx apps/web/src/app/habits/page.tsx apps/web/src/app/planner/_components/planner-task-management.tsx apps/web/src/app/planner/_components/edit-task-dialog.tsx
git commit -m "feat(web): hide archived habits from active surfaces"
```

---

### Task 7: Analytics archive behavior and docs

**Files:**
- Modify: `apps/web/src/app/analytics/_components/analytics.tsx`
- Modify: `docs/analytics-progress.md`

**Interfaces:**
- Consumes: `getLastEligibleDateForHabit`, `isHabitActive`, `computeHabitStability` archive-aware behavior from Task 3.

- [ ] **Step 1: Update analytics wiring**

In `analytics.tsx`:
- Import `getLastEligibleDateForHabit` from `@/lib/habit-progress` and `isHabitActive` from `@/lib/types`.
- Pass `habitCount={sortedHabits.filter(isHabitActive).length}` to `SummaryCards`.
- Build `perHabitData` only for metrics with `metric.target > 0`:

```ts
const perHabitData: PerHabitPoint[] = sortedHabits.flatMap(
  (habit, index): PerHabitPoint[] => {
    const metric = selectedMetrics[index];
    if (!metric || metric.target <= 0) return [];
    return [
      {
        name: habit.name,
        days: metric.completed,
        total: metric.target,
        fill: getCategory(habit.category).color,
      },
    ];
  },
);
```

- Update `streaks` current calculation to end at `getLastEligibleDateForHabit(habit, todayStart)` instead of `todayStart`:

```ts
const streakEnd = getLastEligibleDateForHabit(habit, todayStart);
const currentStreakEnd = completions[`${habit.id}__${toKey(streakEnd)}`]
  ? streakEnd
  : subDays(streakEnd, 1);
```

Use `currentStreakEnd` in the existing `allTimeStreakDays.filter(...)` call; keep best streak eligibility-filtered.

- [ ] **Step 2: Update analytics docs**

In `docs/analytics-progress.md`, under "Shared progress rules", add a bullet:

```md
- Archived habits count only from creation through the day before their archive
  week (`habits.archived_on`, the Saturday starting the hidden week). Past
  periods keep their history; the archive week and later dates contribute no
  target or completions.
```

- [ ] **Step 3: Run full verification**

Run: `npm run lint`
Run: `npm run test`
Run: `npm run build`
Expected: all commands pass. If a local Postgres is configured, also run `npm run db:status` and confirm the new migration is applied/no drift. If the app can be run locally, smoke-check the manual flow from the spec: archive an active habit → hidden from today/home/current calendar week/active counts/planner new-task picker/milestones index; previous calendar weeks still show it; Archived habits lists it; restore brings it back with history intact.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/analytics/_components/analytics.tsx docs/analytics-progress.md
git commit -m "feat(web): align analytics with archived habits"
```
