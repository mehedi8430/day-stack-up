# Deep Work Tag and Habit-Linked Planner Tasks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let planner tasks carry a Deep Work tag and an optional habit link, auto-complete the linked habit when a task becomes done, and show deep work minutes in Analytics Time Worked.

**Architecture:** Add `is_deep_work` and `habit_id` to planner tasks and `source` to completions. A shared server-side sync helper runs inside planner/focus task-write transactions to maintain task-sourced completions while preserving manual check-ins. Web adds planner controls/badges and a compact Time Worked summary.

**Tech Stack:** NestJS + Prisma/Postgres API (Vitest), Next.js 16 + React 19 + Zustand web app (Node test scripts), Zod, Tailwind/shadcn.

**Spec:** `docs/superpowers/specs/2026-12-31-deep-work-tag-and-habit-linked-tasks-design.md`

## Global Constraints

- **Do not create git commits or touch git history during implementation.** Leave all changes in the working tree.
- No Prisma in the web app; no server actions for mutations; no direct service instantiation.
- Every API query/write filters by the authenticated `userId`; reject unowned habit references before writing.
- Do not edit existing migrations; ship one new migration with guarded raw SQL for the CHECK constraint.
- API is ESM: relative imports use `.js`; Vitest mocks use `vi.fn()`.
- Preserve existing priority (`low`/`medium`/`high`), focus timer, habit progress, and analytics calculations.
- Completion sync must run server-side inside the same transaction as the task write from planner update/move/delete **and** focus finish `markTaskDone` paths.
- All commands run from repo root unless noted.

## Review Focus

- Unowned/foreign habit id on task create or update — must reject before any task write and never leak/write another user's habit. Covered by Task 2 tests.
- Manual check-in survives task undo/delete/move while an auto check-in is cleared only when no other done linked task remains — covered by Task 3 (`deleteMany` filters `source: 'task'`, `findFirst` sees other done task) and Task 4 tests.
- Changing a done task's linked habit moves auto-completion from old habit to new — covered by Task 3 test.
- Focus finish with "Mark this task as done" auto-completes the linked habit in both finish branches — covered by Task 5 tests.
- Deep work minutes count only `isDeepWork` task minutes and a zero-logged-time period never divides by zero — covered by Task 7 tests.

---

### Task 1: Schema, migration, Prisma client, and planner contracts

**Files:**
- Modify: `prisma/schema.prisma` (`Habit`, `Completion`, `DailyPlannerTask`)
- Create: `prisma/migrations/20261231120000_add_deep_work_and_task_habits/migration.sql`
- Modify: `apps/api/src/common/api-contracts.ts`
- Modify: `apps/api/src/features/planner/planner.mapper.ts`
- Modify: `apps/web/src/lib/planner-types.ts`
- Modify: `apps/web/src/lib/api/contracts.ts`
- Modify: `apps/web/src/stores/planner.store.ts`
- Modify: `apps/api/src/features/planner/planner.service.spec.ts` (fixture + mapping test)

**Interfaces:**
- Produces: `PlannerTask` (API + web) adds `habitId: string | null; isDeepWork: boolean;`
- Produces: `PlannerTaskCreateInput`/`PlannerTaskUpdateInput` accept optional `habitId?: string | null; isDeepWork?: boolean;`
- Produces: Prisma `DailyPlannerTask.habitId` / `isDeepWork`, `Completion.source`

- [ ] **Step 1: Write the failing mapping test**

Add `habitId: null, isDeepWork: false` to `taskRow()` in `planner.service.spec.ts`, then add:

```ts
it('maps deep work flag and habit link on tasks', async () => {
  const { prisma, mocks } = createPrisma();
  mocks.dailyPlannerTask.findMany.mockResolvedValue([
    taskRow({ habitId: 'habit-1', isDeepWork: true }),
  ]);
  const service = new PlannerService(prisma);

  const result = await service.getTasks(user, {
    from: '2026-11-21',
    to: '2026-11-27',
  });

  expect(result.tasks[0]).toEqual(
    expect.objectContaining({ habitId: 'habit-1', isDeepWork: true }),
  );
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npm test --workspace @daystackup/api -- src/features/planner/planner.service.spec.ts`
Expected: FAIL — returned task lacks `habitId`/`isDeepWork`.

- [ ] **Step 3: Add schema fields and migration**

In `prisma/schema.prisma`:
- `Habit`: add `plannerTasks DailyPlannerTask[]`.
- `Completion`: add `source String @default("manual")`.
- `DailyPlannerTask`: add
  `isDeepWork Boolean @default(false) @map("is_deep_work")`,
  `habitId String? @map("habit_id") @db.Uuid`,
  `habit Habit? @relation(fields: [habitId], references: [id], onDelete: SetNull, onUpdate: NoAction)`,
  and `@@index([habitId], map: "idx_daily_planner_tasks_habit_id")`.

Create `migration.sql`:

```sql
ALTER TABLE "daily_planner_tasks"
  ADD COLUMN "is_deep_work" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "habit_id" UUID;

ALTER TABLE "daily_planner_tasks"
  ADD CONSTRAINT "daily_planner_tasks_habit_id_fkey"
  FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX "idx_daily_planner_tasks_habit_id" ON "daily_planner_tasks"("habit_id");

ALTER TABLE "completions"
  ADD COLUMN "source" TEXT NOT NULL DEFAULT 'manual';

ALTER TABLE "completions"
  ADD CONSTRAINT "completions_source_check"
  CHECK ("source" IN ('manual', 'task'));
```

- [ ] **Step 4: Update contracts, mapper, DTO-facing types, store, and fixtures**

- API `api-contracts.ts`: `PlannerTask` adds `habitId: string | null; isDeepWork: boolean;`.
- `planner.mapper.ts`: mapper input includes `habitId: string | null; isDeepWork: boolean;` and returns both.
- Web `planner-types.ts`: same two required fields on `PlannerTask`.
- Web `api/contracts.ts`: add optional `habitId?: string | null; isDeepWork?: boolean;` to `PlannerTaskCreateInput` and `PlannerTaskUpdateInput`.
- `planner.store.ts`: `NewPlannerTaskInput` and `PlannerTaskUpdates` accept optional `habitId`/`isDeepWork`; `newTask` sets `habitId: data.habitId ?? null`, `isDeepWork: data.isDeepWork ?? false`.

- [ ] **Step 5: Regenerate Prisma and verify**

Run: `npm run prisma:generate && npm run db:validate && npm test --workspace @daystackup/api -- src/features/planner/planner.service.spec.ts`
Expected: Prisma schema valid, generate succeeds, mapping test PASSES.

---

### Task 2: Planner API persists and validates Deep Work and habit link

**Files:**
- Modify: `apps/api/src/common/api-contracts.ts` (add `PLANNER_HABIT_ERROR = 'Habit not found'`)
- Modify: `apps/api/src/features/planner/dto/create-planner-task.dto.ts`
- Modify: `apps/api/src/features/planner/dto/update-planner-task.dto.ts`
- Modify: `apps/api/src/features/planner/planner.service.ts`
- Modify: `apps/api/src/features/planner/planner.service.spec.ts`

**Interfaces:**
- Consumes: Task 1 contract fields.
- Produces: `POST/PATCH` planner task schemas accept `habitId: z.uuid().nullable().optional()` (via `idSchema`) and `isDeepWork: z.boolean().optional()`.
- Produces: `PlannerService.createTask` validates owned habit with `habit.findFirst({ where: { id, userId }, select: { id: true } })`, stores `habitId: input.habitId ?? null`, `isDeepWork: input.isDeepWork ?? false`; throws `NotFoundException(PLANNER_HABIT_ERROR)` for unowned/unknown habit.
- Produces: `updateTask` validates non-null `habitId` the same way and writes `habitId`/`isDeepWork` when defined.

- [ ] **Step 1: Write failing service tests**

Add `habit: { findFirst: vi.fn() }` to `createPrisma()` mocks. Update existing create test's exact `create` data expectation with `habitId: null, isDeepWork: false`. Add tests:

```ts
it('creates a task with deep work flag and owned habit link', async () => {
  const { prisma, mocks } = createPrisma();
  mocks.habit.findFirst.mockResolvedValue({ id: 'habit-1' });
  mocks.dailyPlannerTask.count.mockResolvedValue(0);
  mocks.dailyPlannerTask.create.mockResolvedValue(
    taskRow({ habitId: 'habit-1', isDeepWork: true }),
  );
  const service = new PlannerService(prisma);

  await service.createTask(user, {
    title: 'Deep work block',
    date: '2026-11-21',
    priority: 'high',
    habitId: 'habit-1',
    isDeepWork: true,
  });

  expect(mocks.habit.findFirst).toHaveBeenCalledWith({
    where: { id: 'habit-1', userId: user.id },
    select: { id: true },
  });
  expect(mocks.dailyPlannerTask.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ habitId: 'habit-1', isDeepWork: true }),
  });
});

it('rejects linking a created task to a habit outside the user scope', async () => {
  const { prisma, mocks } = createPrisma();
  mocks.habit.findFirst.mockResolvedValue(null);
  const service = new PlannerService(prisma);

  await expect(
    service.createTask(user, {
      title: 'Deep work block',
      date: '2026-11-21',
      priority: 'high',
      habitId: 'habit-other',
    }),
  ).rejects.toThrow(new NotFoundException(PLANNER_HABIT_ERROR));
  expect(mocks.dailyPlannerTask.count).not.toHaveBeenCalled();
  expect(mocks.dailyPlannerTask.create).not.toHaveBeenCalled();
});

it('rejects linking an updated task to a habit outside the user scope', async () => {
  const { prisma, mocks } = createPrisma();
  mocks.habit.findFirst.mockResolvedValue(null);
  const service = new PlannerService(prisma);

  await expect(
    service.updateTask(user, 'task-1', { habitId: 'habit-other' }),
  ).rejects.toThrow(new NotFoundException(PLANNER_HABIT_ERROR));
  expect(mocks.dailyPlannerTask.update).not.toHaveBeenCalled();
});
```

Also extend the existing update test to pass `isDeepWork: true` and expect it in `data`; add a test that updating with an owned `habitId` validates ownership (`habit.findFirst` called) and writes `habitId`; add a clear-link expectation (`habitId: null` writes `habitId: null` without calling `habit.findFirst`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test --workspace @daystackup/api -- src/features/planner/planner.service.spec.ts`
Expected: FAIL — habit validation missing, new fields not stored.

- [ ] **Step 3: Implement DTOs and service changes**

- DTOs: add `habitId: idSchema.nullable().optional()` and `isDeepWork: z.boolean().optional()` to both schemas (import `idSchema`).
- `createTask`: if `input.habitId` non-null, verify via `this.prisma.habit.findFirst`; then include `habitId: input.habitId ?? null`, `isDeepWork: input.isDeepWork ?? false` in `create` data.
- `updateTask`: if `updates.habitId !== undefined && updates.habitId !== null`, verify habit ownership before update; add `if (updates.habitId !== undefined) values.habitId = updates.habitId;` and `if (updates.isDeepWork !== undefined) values.isDeepWork = updates.isDeepWork;`.

- [ ] **Step 4: Run tests and lint**

Run: `npm test --workspace @daystackup/api -- src/features/planner/planner.service.spec.ts && npm run lint --workspace @daystackup/api`
Expected: PASS, no lint errors.

---

### Task 3: Shared habit-completion sync helper

**Files:**
- Create: `apps/api/src/features/planner/task-habit-sync.ts`
- Create: `apps/api/src/features/planner/task-habit-sync.spec.ts`

**Interfaces:**
- Produces:

```ts
export const taskHabitSelect = {
  id: true,
  habitId: true,
  date: true,
  status: true,
} satisfies Prisma.DailyPlannerTaskSelect;

export interface TaskHabitState {
  id: string;
  habitId: string | null;
  date: Date;
  status: string;
}

export async function syncHabitCompletionsForTaskChange(
  tx: Prisma.TransactionClient,
  userId: string,
  before: TaskHabitState | null,
  after: TaskHabitState | null,
): Promise<void>;
```

- [ ] **Step 1: Write failing helper tests**

In `task-habit-sync.spec.ts`, mock `tx` with `dailyPlannerTask.findFirst`, `completion.upsert`, `completion.deleteMany`. Cover:

```ts
const date = new Date('2026-11-21T00:00:00.000Z');
const planned = { id: 'task-1', habitId: 'habit-1', date, status: 'planned' };
const done = { ...planned, status: 'done' };
```

1. `completes the linked habit when a task becomes done` — before `planned`, after `done`; expect `upsert` with `where: { habitId_date: { habitId: 'habit-1', date } }`, `create` `{ userId: 'user-1', habitId: 'habit-1', date, completed: true, source: 'task' }`, `update` `{ completed: true, updatedAt: expect.any(Date) }`; no `deleteMany`.
2. `leaves an unchanged done task alone` — before `done`, after `done`; expect no `upsert`, no `deleteMany`, no `findFirst`.
3. `keeps the completion when another done task still feeds the habit` — before `done`, after `{ ...done, status: 'planned' }`; `findFirst` resolves `{ id: 'task-2' }`; expect `findFirst` where `{ userId, habitId: 'habit-1', date, status: 'done' }` and no `deleteMany`.
4. `clears only task-sourced completion when the last done linked task leaves done` — before `done`, after planned, `findFirst` null; expect `deleteMany({ where: { userId, habitId: 'habit-1', date, source: 'task' } })`.
5. `moves a completion when a done task changes habit` — before `done` habit-1, after `done` habit-2; `findFirst` null; expect `deleteMany` for habit-1 `source: 'task'` and `upsert` for habit-2 `source: 'task'`.
6. `clears the old date when a done task moves to another day` — before done old date, after planned new date; expect `deleteMany` on old date.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test --workspace @daystackup/api -- src/features/planner/task-habit-sync.spec.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement helper**

Logic:
- If `before` was done with a habit and `after` is missing, not done, has a different habit, or a different date: when `tx.dailyPlannerTask.findFirst({ where: { userId, habitId: before.habitId, date: before.date, status: 'done' }, select: { id: true } })` returns null, run `tx.completion.deleteMany({ where: { userId, habitId: before.habitId, date: before.date, source: 'task' } })`.
- If `after` is done with a habit and (`before` missing, `before` not done, different habit, or different date): run `tx.completion.upsert({ where: { habitId_date: { habitId: after.habitId, date: after.date } }, create: { userId, habitId: after.habitId, date: after.date, completed: true, source: 'task' }, update: { completed: true, updatedAt: new Date() } })`.
- Otherwise do nothing.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test --workspace @daystackup/api -- src/features/planner/task-habit-sync.spec.ts`
Expected: PASS.

---

### Task 4: Wire sync into planner mutations and mark manual completions

**Files:**
- Modify: `apps/api/src/features/planner/planner.service.ts`
- Modify: `apps/api/src/features/planner/planner.service.spec.ts`
- Modify: `apps/api/src/features/habits/habits.service.ts`
- Modify: `apps/api/src/features/habits/habits.service.spec.ts`

**Interfaces:**
- Consumes: `syncHabitCompletionsForTaskChange`, `taskHabitSelect`, `TaskHabitState`.
- Produces: `updateTask`, `moveTask`, `deleteTask` wrap task write + sync in one `$transaction`.
- Produces: manual completion writes (`toggleCompletion`/`setCompletion` when completing) set `source: 'manual'`.

- [ ] **Step 1: Write failing planner tests**

Refactor `planner.service.spec.ts` `createPrisma()`: keep top-level `dailyPlannerTask` and `habit.findFirst` mocks for get/create/reorder, add `$transaction` that runs its callback against a `tx` mock containing `dailyPlannerTask` (`findFirst`, `count`, `update`, `delete`), `habit.findFirst`, and `completion` (`upsert`, `deleteMany`). Update existing update/move/delete tests to use tx mocks and include `taskHabitSelect` before-row mocks. Add tests:

- `auto-completes the linked habit when a task is marked done`: update a `planned` linked task to `done`; expect `tx.completion.upsert` with `source: 'task'`.
- `clears auto completion when last done task is reopened and keeps manual via source filter`: before done, update to `in_progress`; `tx.dailyPlannerTask.findFirst` first returns before row (`taskHabitSelect`) then returns null for the helper's other-done check; expect `tx.completion.deleteMany` with `source: 'task'`.
- `keeps completion when another done task still feeds the habit`: helper's second `findFirst` returns `{ id: 'task-2' }`; expect no `deleteMany`.
- `clears old-date auto completion when a done linked task moves`: move task to next day; update returns status `planned` with new date; expect `deleteMany` for old date `source: 'task'` and no `upsert`.
- `clears auto completion when a done linked task is deleted`: delete returns task with habit/date/status done; helper's other-done check returns null; expect `deleteMany`.
- `does not change completions when a done task edit leaves status and habit unchanged`: expect no upsert/deleteMany.

- [ ] **Step 2: Write failing habits tests**

- Update existing "creates a missing completion..." expectation to include `source: 'manual'`.
- Add: toggling an existing incomplete completion on sends `update` data containing `completed: true, source: 'manual'`.
- Add: `setCompletion` creating a completion sends `source: 'manual'`.
- Add: `setCompletion` completing an existing row sends `update` data containing `source: 'manual'`.

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test --workspace @daystackup/api -- src/features/planner/planner.service.spec.ts src/features/habits/habits.service.spec.ts`
Expected: FAIL — no `source` writes, no sync calls.

- [ ] **Step 4: Implement planner transaction wiring**

- `updateTask`: run in `$transaction`: fetch `before` with `tx.dailyPlannerTask.findFirst({ where: { id, userId }, select: taskHabitSelect })`; if missing throw `NotFoundException('Task not found')`; validate habit ownership via `tx.habit.findFirst` if non-null; update via `tx.dailyPlannerTask.update`; call `syncHabitCompletionsForTaskChange(tx, userId, before, task)`; return mapped task. Validation errors (duration/time) still throw before opening the transaction.
- `moveTask`: run read-validations, count, update, and sync in one `$transaction`; keep existing conflict checks; fetch `before` fields include `id, habitId, date, status, durationMinutes` plus open-session select; response shape unchanged. After update returns full row, pass it as `after`.
- `deleteTask`: run lookup/conflict check/delete/sync in one `$transaction`; select adds `id, habitId, date, status` to open-session select; pass task as `before`, `null` as `after`.
- `createTask` still validates habit ownership directly (created tasks are `planned`; no sync needed).

- [ ] **Step 5: Implement habits source writes**

- `toggleCompletion`: create data adds `source: 'manual'`; updating an existing incomplete row adds `source: 'manual'`.
- `setCompletion`: when `completed` true, create adds `source: 'manual'`, update adds `source: 'manual'`; deleting when false unchanged.
- Leave `mapCompletion` contract unchanged.

- [ ] **Step 6: Run tests and lint**

Run: `npm test --workspace @daystackup/api -- src/features/planner/planner.service.spec.ts src/features/habits/habits.service.spec.ts && npm run lint --workspace @daystackup/api`
Expected: PASS.

---

### Task 5: Sync habit completion from focus finish "mark task done"

**Files:**
- Modify: `apps/api/src/features/focus/focus.service.ts`
- Modify: `apps/api/src/features/focus/focus.service.spec.ts`

**Interfaces:**
- Consumes: `syncHabitCompletionsForTaskChange`, `taskHabitSelect` from `../planner/task-habit-sync.js`.

- [ ] **Step 1: Write failing focus tests**

Update focus `createPrisma()` `tx` mock: add `completion: { upsert: vi.fn(), deleteMany: vi.fn() }`, and `dailyPlannerTask.findFirst: vi.fn()`. Update existing finish test: mock `tx.dailyPlannerTask.findFirst` to return `{ id: 'task-1', habitId: null, date: new Date('2026-11-21T00:00:00.000Z'), status: 'planned' }`, `tx.dailyPlannerTask.update` to return `{ id: 'task-1', habitId: null, date, status: 'done' }`; expect update call to include `select: taskHabitSelect` (or object with the four fields).

Add:
- `auto-completes the linked habit when finishing with markTaskDone`: active session, task before `{ habitId: 'habit-1', status: 'planned', date }`, update returns `{ habitId: 'habit-1', status: 'done', date }`; expect `tx.completion.upsert` with `create` containing `source: 'task'`, `completed: true`.
- `marks an already-completed session task done and syncs its habit`: `tx.focusSession.findFirst` returns `sessionRow({ status: 'completed', endedAt: new Date(...) })`; call `finishSession(user, 'session-1', true)`; same task mocks/expectation.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test --workspace @daystackup/api -- src/features/focus/focus.service.spec.ts`
Expected: FAIL — new mocks/upsert expectations unmet.

- [ ] **Step 3: Implement both finish branches**

In both `markTaskDone` paths inside `finishSession`'s transaction:
1. `const before = await tx.dailyPlannerTask.findFirst({ where: { id: session.taskId, userId: user.id }, select: taskHabitSelect });`
2. `const updatedTask = await tx.dailyPlannerTask.update({ where: { id: session.taskId, userId: user.id }, data: { status: 'done', updatedAt: now }, select: taskHabitSelect });`
3. `await syncHabitCompletionsForTaskChange(tx, user.id, before, updatedTask);`

Keep `taskUpdates` response shape unchanged.

- [ ] **Step 4: Run tests and lint**

Run: `npm test --workspace @daystackup/api -- src/features/focus/focus.service.spec.ts && npm run lint --workspace @daystackup/api`
Expected: PASS.

---

### Task 6: Planner UI controls and badges

**Files:**
- Modify: `apps/web/src/app/planner/page.tsx`
- Modify: `apps/web/src/app/planner/_components/planner-management.tsx`
- Modify: `apps/web/src/app/planner/_components/planner-task-management.tsx`
- Modify: `apps/web/src/app/planner/_components/new-task-form.tsx`
- Modify: `apps/web/src/app/planner/_components/edit-task-dialog.tsx`
- Modify: `apps/web/src/app/planner/_components/task-row.tsx`

**Interfaces:**
- Produces props: `PlannerManagement` takes `habits: Habit[]`; `PlannerTaskManagement` takes `habits: Habit[]`; `NewTaskForm` takes `{ date, habits }`; `EditTaskDialog` takes `{ habits }`; `TaskRow` takes `{ task, habits }` (`Habit` from `@/lib/types`).

- [ ] **Step 1: Load habits on the planner page and thread the prop**

In `planner/page.tsx` fetch in parallel:

```tsx
const [{ tasks }, { habits }] = await Promise.all([
  serverApi.planner.getTasks(start, end),
  serverApi.habits.getInitialData(),
]);
```

Pass `habits={habits}` to `PlannerManagement`; pass through to `PlannerTaskManagement`, `NewTaskForm`, `TaskRow`, and `EditTaskDialog`.

- [ ] **Step 2: Add controls to create and edit forms**

`NewTaskForm` state adds `habitId` (`""` default) and `isDeepWork` (`false`). In the details section add:
- Habit `<select id="task-habit">` labeled "Habit": `<option value="">No habit</option>` plus `habits.map(h => <option key={h.id} value={h.id}>{h.name}</option>)`.
- Checkbox labeled "Deep Work" (`id="task-deep-work"`) toggling `isDeepWork`.

Submit adds `habitId: habitId || null`, `isDeepWork`; reset both after success.

`EditTaskForm` initializes `habitId = task.habitId ?? ""`, `isDeepWork = task.isDeepWork`; same controls with ids `edit-habit`/`edit-deep-work`; submit adds `habitId: habitId || null`, `isDeepWork`.

- [ ] **Step 3: Add task-row badges**

In `TaskRow`:
- Resolve `const habit = task.habitId ? habits.find((h) => h.id === task.habitId) : undefined;`
- When `task.isDeepWork`, render a violet outline badge next to the priority badge with text `Deep Work` (e.g. `rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-violet-700 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-300`).
- When `habit`, render a subtle chip with a category color dot (`getCategory(habit.category).color` from `@/lib/types`) and `habit.name`.

- [ ] **Step 4: Verify types, lint, and existing tests**

Run: `npx tsc --noEmit -p apps/web/tsconfig.json && npm run lint --workspace @daystackup/web && npm run test --workspace @daystackup/web`
Expected: PASS.

---

### Task 7: Analytics Time Worked deep work summary

**Files:**
- Modify: `apps/web/src/lib/time-worked.ts`
- Modify: `apps/web/scripts/time-worked.test.mjs`
- Modify: `apps/web/src/app/analytics/_components/time-worked-chart.tsx`

**Interfaces:**
- Produces: `getActualDeepWorkMinutes(tasks: PlannerTask[], date: string): number`
- Produces: `getDeepWorkPercent(deepWorkMinutes: number, totalMinutes: number): number` (returns `0` when `totalMinutes <= 0`, otherwise rounded percentage)

- [ ] **Step 1: Write failing tests**

Update `time-worked.test.mjs` `task()` helper to include `isDeepWork = false` and import the new helpers. Add:

```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test apps/web/scripts/time-worked.test.mjs`
Expected: FAIL — helper exports missing.

- [ ] **Step 3: Implement helpers and summary line**

- In `time-worked.ts`, filter `task.date === date && task.isDeepWork` and sum `durationMinutes ?? 0`; implement `getDeepWorkPercent` as described.
- In `TimeWorkedChart`, compute over the existing `elapsedDays`:

```tsx
const deepWorkMinutes = elapsedDays.reduce(
  (total, day) => total + getActualDeepWorkMinutes(tasks, toKey(day)),
  0,
);
const deepWorkShare = getDeepWorkPercent(deepWorkMinutes, totalMinutes);
```

Render one compact line between the stat grid and chart:

```tsx
<div className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
  <span className="font-medium text-foreground">Deep work</span>
  <span className="tabular-nums">{formatDuration(deepWorkMinutes)}</span>
  <span aria-hidden="true">·</span>
  <span>
    {totalMinutes > 0
      ? `${deepWorkShare}% of logged time`
      : "No time logged yet"}
  </span>
</div>
```

- [ ] **Step 4: Run tests, types, and lint**

Run: `node --test apps/web/scripts/time-worked.test.mjs && npx tsc --noEmit -p apps/web/tsconfig.json && npm run lint --workspace @daystackup/web`
Expected: PASS.

---

### Task 8: Full verification

- [ ] **Step 1: Run the full checks**

Run: `npm run prisma:generate && npm run db:validate && npm run lint && npm run test && npx tsc --noEmit -p apps/web/tsconfig.json`
Expected: all pass.

- [ ] **Step 2: Run production build**

Run: `npm run build`
Expected: both workspaces build; if environment variables are missing, report the exact missing variable rather than changing code.

- [ ] **Step 3: Migration check when a database is configured**

If `DATABASE_URL` or `SUPABASE_DATABASE_URL` is set, run `npm run db:migrate` then `npm run db:status`; expected: new migration applies and status is up to date. Otherwise report that the migration was validated with `prisma validate` only.

- [ ] **Step 4: Manual functional check (dev app if available)**

Verify: create a linked Deep Work task → badge/dropdown show; mark task done → habit completes for that date in Home/Calendar; reopen/delete task → auto check clears, manual check survives; finish a focus session with "Mark this task as done" → habit completes; Analytics Time Worked deep work line matches flagged tasks. Report results; make no git commits.
