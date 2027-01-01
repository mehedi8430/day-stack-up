# Deep Work Tag and Habit-Linked Planner Tasks — Design

**Date:** 2026-12-31
**Status:** Draft — pending approval

## Intent

The user wants to spend 2–5 hours on deep work every day. Today the planner
can time tasks and habits can be checked by hand, but the two are not
connected, and there is no way to mark which tasks are deep work. This feature
lets a planner task say "this is deep work" and "this task fulfils habit X", so
finishing a linked task automatically completes that habit for the task's day,
and Analytics Time Worked reports how much logged time was deep work.

## Goals

- Add a Deep Work tag to planner tasks that is independent of priority.
- Let each planner task optionally link to one habit.
- When a linked task becomes done, automatically mark that habit complete for
  the task's date.
- Keep manual habit check-ins authoritative; task edits, un-done transitions,
  moves, and deletes must never erase a manual completion.
- Show deep work minutes alongside total logged time in Analytics Time Worked
  for the selected period.
- Preserve all existing planner, focus timer, habit progress, and analytics
  behavior when the new fields are unused.

## Non-goals

- A fourth priority level or any change to low/medium/high priority.
- Multiple tags per task, custom tag names, or tag management.
- Linking one task to multiple habits, or creating tasks from the habit or
  calendar pages.
- Turn-based habit tracking; habits stay binary daily completions, and focus
  timer minutes do not directly complete a habit.
- A dedicated deep work chart, report, filter, goal, or settings field. The
  existing work goals stay the only work-time goal.
- Backfilling or auto-completing habits from tasks that were already done before
  this feature ships (those tasks have no habit link until the user sets one).
- Notifications, reminders, or streak changes.

## Anti-goals

- Unchecking a task or editing its notes silently erases a manual habit
  check-in.
- Linking a task completes its habit before the task is actually done.
- Deep Work becomes a priority value, or non-deep-work minutes count as deep
  work time.
- One user can link a task to another user's habit.

## Decisions

Confirmed by the user:

- Deep Work is a separate tag, not a fourth priority level.
- A linked habit is marked complete automatically only when the task is marked
  done.

Proposed (my calls, open to correction):

- **Habit completion source is tracked.** `completions` gains a `source`
  column (`manual` or `task`) so auto-completed checks can be reverted without
  touching manual checks.
- **Reversal follows the last done task.** If linked tasks are un-done, moved,
  deleted, or re-linked and another done task still feeds the same habit on the
  same date, the completion stays. Otherwise a `task`-sourced completion is
  removed; a `manual` completion stays.
- **Editing a done task with unchanged status and habit does not touch the
  completion**, so a user's manual uncheck survives edits to title, notes, or
  time.
- **One habit per task, optional.** The dropdown includes "No habit".
- **Deep work visibility is one compact summary line in Time Worked**, not a
  new chart or goal.

## Data model

Migration is a new Prisma migration; existing migrations are not edited.

### `daily_planner_tasks`

| Column | Type | Rules |
| --- | --- | --- |
| `is_deep_work` | boolean, not null, default `false` | Existing tasks migrate to `false` |
| `habit_id` | uuid, nullable | References `habits(id)` `ON DELETE SET NULL`; indexed |

Prisma adds the optional `habit` relation and the reverse `Habit.plannerTasks`
relation.

### `completions`

| Column | Type | Rules |
| --- | --- | --- |
| `source` | text, not null, default `'manual'` | CHECK `source IN ('manual', 'task')`; existing rows migrate to `manual` |

The CHECK constraint ships as guarded raw SQL in the same migration, matching
the existing constraint migrations.

## Behavior

### Deep Work tag

- `isDeepWork` is created as `false` unless the create input sets it.
- It can be toggled on create and update independently of `priority`.
- Every planner task read returns it, including the analytics overview's
  `plannerTasks`.

### Habit link

- `habitId` is optional and nullable; `null` clears the link.
- On create and update, a non-null `habitId` is validated to exist for the
  authenticated user before any write. Unknown or foreign habit ids are
  rejected with a 4xx error and nothing is changed.
- Deleting a habit sets linked tasks' `habit_id` to null (existing completions
  still cascade-delete with the habit).
- Every read and write stays scoped by `userId`.

### Habit completion sync

The sync runs **server-side inside the same database transaction as the task
write** so every client path has identical behavior. It must run from both:

- `PlannerService.updateTask` (status button changes, edit dialog, etc.)
- `PlannerService.moveTask` and `PlannerService.deleteTask`
- `FocusService.finish` when `markTaskDone` marks the task done, in both the
  already-completed and normal finish branches

A shared helper (for example in the planner feature) should own the completion
logic so planner and focus cannot drift.

Rules:

1. **Becomes done.** When a task changes from any non-done status to `done` and
   has a `habitId`, ensure a completion exists for `(habitId, task.date)`.
   - No row: create one with `source = 'task'`.
   - Row exists (manual or task): leave it complete and keep its existing
     source. Never downgrade a manual completion to `task`.
2. **Set or change habit while already done.** If a done task's `habitId` is
   set or changes, the same ensure rule applies to the new habit. The old
   habit's date is re-evaluated with rule 3.
3. **Stops being done / link removed / moved / deleted.** Re-evaluate the old
   `(habitId, date)` after the task write:
   - If any other `done` task for the same user, habit, and date exists, keep
     the completion.
   - Otherwise delete the completion only when its `source = 'task'`. A
     `manual` completion stays.
4. **Unchanged done task.** If status stays `done` and `habitId` is unchanged,
   do not touch completions. Editing title, notes, time, priority, or the Deep
   Work tag therefore leaves manual overrides alone.
5. **Manual check-ins.** Existing manual toggle/set endpoints set
   `source = 'manual'` whenever they create or update a completed row. Manual
   unchecking keeps its current behavior of deleting the row. If the user
   manually unchecks a habit while a done linked task still exists, that
   override is respected until a later done transition or habit change
   re-applies the auto-completion.
6. **Moves.** Existing move rules stay (blocked by unfinished timer or logged
   time). A move sets status to `planned` and changes the date; the shared sync
   clears a `task`-sourced completion on the old date when no other done linked
   task remains. No completion is created for the new date.
7. **Multiple tasks per habit/day.** Any number of done linked tasks keep one
   shared completion row. Removing one keeps the completion if another done
   linked task for that habit and date remains.
8. **No creation-date restriction.** Auto-completion writes for the task's
   date even if it predates the habit's creation; progress math and the
   calendar already ignore dates before a habit's creation.

Completion rows keep the existing shape consumed by habit progress and
analytics; `source` is internal and does not change the `CompletionRow`
contract or any habit progress calculation.

## API

- `PlannerTask` contract adds `habitId: string | null` and
  `isDeepWork: boolean`; planner mapper and web/API duplicated types update.
- `POST /api/planner/tasks` accepts optional `habitId` (uuid or null) and
  `isDeepWork` (boolean). Defaults: `null`, `false`.
- `PATCH /api/planner/tasks/:id` accepts optional `habitId` (uuid or null) and
  `isDeepWork` (boolean).
- Validation and error messages follow existing planner DTO conventions. Add a
  clear error for an invalid/unowned habit reference.
- `FocusService.finish` keeps its existing response shape; the habit completion
  side effect does not change `taskUpdates`.

## UI

### Planner

- The planner server page loads the user's habits alongside the week's tasks
  and provides the habit list to planner client components. Habit names on
  task rows come from that list; a stale/id missing lookup simply hides the
  chip. Creating habits still happens elsewhere; a page refresh/revisit sees
  new habits.
- **Add task form** (inside "Add details", keeping quick-add fast):
  - **Habit** select: "No habit" plus the user's habits.
  - **Deep Work** checkbox/toggle.
- **Edit task dialog**: same Habit select and Deep Work toggle, pre-filled
  from the task.
- **Task row**: show a Deep Work badge visually distinct from the priority
  badge (e.g. violet outline chip) and a subtle habit chip with the habit's
  name/category color. Both sit alongside the existing priority badge and
  respect the existing terminal/opacity styling.
- Store inputs, optimistic updates, and API client input types carry both
  fields.

### Analytics

- In the existing Time Worked card, add one compact summary line for the
  selected period: deep work minutes (from `isDeepWork` tasks that have logged
  minutes) and its share of total logged time, following the same elapsed-day
  window already used for the card's totals.
- Zero total minutes shows a safe zero state; no divide-by-zero.
- No new chart, tab, or goal field.

## Constraints and security

- Every planner/focus/habit query and write filters by the authenticated
  `userId`; the habit ownership check is explicit.
- New FK/index and CHECK constraint ship in the new migration; existing tables'
  RLS still applies to the new columns.
- No Prisma in the web app, no server actions for mutations, no direct service
  instantiation, `.js` imports in API ESM.
- Multi-step task + completion writes use `$transaction`; concurrent writes
  rely on the existing unique `(habit_id, date)` constraint (upsert rather than
  check-then-create).
- Focus timer, timer billing, planner summary, and habit progress calculations
  are not modified except for the `source` field on completions.

## What's left to the builder

- Exact shape/name/location of the shared completion-sync helper and its
  Prisma helper functions.
- Exact error class/message for invalid/unowned habit references, following
  existing planner patterns.
- Whether the habit selector uses the existing native select styling or the
  shared UI Select component; keep it consistent with the planner's current
  controls.
- Exact badge colors/icons and microcopy, and component extraction for the
  planner habit/deep-work controls.
- Test file organization and fixture details; `source` does not need to be
  exposed in web contracts.

## Verification

- API unit tests in `planner.service.spec.ts` cover: create/update
  `isDeepWork` and `habitId`; habit ownership rejection; done transition
  creating a task-sourced completion; manual completion preserved; un-doing,
  deleting, moving, and re-linking a done task; multiple done tasks for the
  same habit/day; editing an unchanged done task; focus finish with
  `markTaskDone` syncing the habit.
- Habits service tests cover manual toggle/set writing `source = 'manual'` and
  not overriding an existing behavior unexpectedly.
- Web tests cover any extracted pure helpers (e.g. deep work minutes
  calculation) and planner/analytics contract types.
- `npm run lint`, `npm run test`, and `npm run build` pass; the new migration
  applies cleanly and `prisma migrate status` is up to date.

## Success measures

- A user can tag a task as Deep Work in the planner, see it on the task row,
  and see deep work minutes in Time Worked.
- Marking a habit-linked task done marks that habit done for the task's date
  in Home, Calendar, and analytics, without a second manual check-in.
- Un-doing or deleting that task never removes a habit check-in the user made
  by hand, and never leaves a stale auto-completion when no done linked task
  remains.
