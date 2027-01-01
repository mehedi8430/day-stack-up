# Habit Archive — Design

**Date:** 2027-01-01
**Status:** Approved (updated by the same-day deletion-removal follow-up)

> **Follow-up update:** after the archive feature shipped, the user decided
> habits can no longer be permanently deleted. Archive/restore is now the only
> habit lifecycle flow; the `DELETE /habits/:id` endpoint, web client/store
> method, and all Delete UI were removed. The archive/restore semantics below
> are otherwise unchanged.

## Intent

Users adjust their habits over time (for example at the new year): some habits
stop being relevant, others are added. The way to stop tracking a habit is
**Archive**, which preserves all of its completions, schedule history, and
topics while hiding the habit from active tracking starting with the week it is
archived. Archived habits stay visible in past calendar weeks and can be
reviewed and restored later. Permanent deletion is no longer exposed anywhere
in the product; account deletion and database-level cascades remain as-is.

## Goals

- Add an **Archive habit** action that preserves all completions, schedule
  history, notes, topics/milestones, and planner task links.
- An archived habit is hidden from active lists starting in the **Saturday–Friday
  week containing the archive date** (the "archive week").
- The archive week and every later week treat the habit as ineligible: no
  calendar checkboxes, no target share, no active-habit counts.
- All weeks **before** the archive week continue to show the archived habit in
  the calendar with its usable history and correct progress/analytics.
- Provide an **Archived habits** list on the calendar page with a **Restore**
  action.
- Remove permanent habit deletion end-to-end — API route/service, web path
  helper/client method/store action, and every Delete button/menu/dialog — so
  archive/restore is the only habit lifecycle exit.

## Non-goals

- Deleting, hiding, or mutating completion rows when archiving.
- Per-date partial-week archiving: the whole archive week is hidden.
- Archiving from the home dashboard or planner; archiving lives on the calendar
  habit actions.
- Automatic archive after inactivity, archive reminders, or archive schedules.
- Editing an archived habit while it is archived (restore first, then edit).
- New analytics charts or screens dedicated to archived habits.
- Reintroducing a permanent-delete path or delete confirmation for habits;
  archive/restore replaces deletion rather than warning before it.
- Removing Prisma relation cascades, FK behavior, or account-deletion handling;
  this follow-up needs no migration and does not edit the schema relations.

## Anti-goals

- Losing any completion, schedule, note, milestone, or planner link when a habit
  is archived.
- An archived habit still appearing in today's check-in, home habit list,
  current/future calendar week, active Habit count, planner "new task" picker,
  or milestones index.
- An archived habit disappearing from past calendar weeks or from analytics
  history for periods before the archive week.
- Two users' habits crossing: archive, restore, and list data stay scoped to the
  authenticated `userId`.
- Restoring a habit restoring stale eligibility in the archive week beyond what
  the user expects: restore removes the archive marker entirely, making the
  habit active again with all history visible.
- Any reachable permanent-delete action or endpoint for habits, including from
  the archived list or either row menu; deletion is not offered as an
  alternative to archive.

## Decisions

Confirmed by the user:

- Keep history; hiding is the point of archive.
- Hidden starting the archived date's week; all previous weeks still show the
  habit in the calendar.
- An archived habits list must be available.
- **Permanent habit deletion is removed entirely (same-day follow-up).** There
  is no `DELETE /habits/:id` endpoint, no web `habits.delete`/`deleteHabit`
  client or store action, and no Delete menu item, button, or confirmation
  dialog. Archive is the only lifecycle exit and restore is the only way back.
  Database cascades and account deletion are intentionally left untouched, and
  no migration is required.

Proposed (my calls, open to correction):

- **`archived_on` is a date, not a timestamp.** It stores the Saturday that
  starts the archive week, matching how `habit_schedules.starts_on` stores the
  Saturday a weekly-target change takes effect. The archive week is determined
  with the same server UTC Saturday rule used by weekly-target updates.
- **Archived is derived from `archivedOn !== null` for active lists.** No
  separate archived flag or deleted state.
- **The Archived habits list lives on the calendar page**, opened from a toolbar
  button showing the archived count. Calendar is the habit management surface
  where create/edit/archive/restore live.
- **Archiving uses a confirmation dialog** explaining that history is kept, the
  habit is hidden starting this week, and it can be restored. Restore happens
  immediately with a toast.
- **Restore places the habit at the end of the active habit order.** Archived
  habits keep their old `sort_order` while archived; restoring moves them to the
  end so they do not collide with the current active order.
- **Planner preserves existing links to archived habits.** New-task pickers only
  offer active habits, but editing a task already linked to an archived habit
  keeps that habit selected and labels it "(archived)" so saving an unrelated
  edit does not silently clear the link.
- **Analytics keeps archived habits in history.** Past selected periods include
  them normally; current/future periods exclude them from the archive week
  onward. Active Habits count excludes archived habits.

## Data model

Migration is a new Prisma migration; existing migrations are not edited.

### `habits`

| Column | Type | Rules |
| --- | --- | --- |
| `archived_on` | `date`, nullable | Null = active. Non-null = Saturday `yyyy-mm-dd` starting the hidden archive week. No default, no backfill (existing habits stay active). |

Prisma adds `archivedOn DateTime? @map("archived_on") @db.Date` to `Habit`. No
related rows are deleted or updated by archive. The Prisma relation cascades and
database-level FK behavior stay unchanged (they still apply if a habit row is
removed directly, for example through account deletion), but the application no
longer exposes any habit-delete endpoint or UI action.

## Effective eligibility

The shared habit eligibility rule in `apps/web/src/lib/habit-progress.ts` gains
the archive bound:

- A habit is eligible on a date when `dateKey >= createdOn` **and**
  `archivedOn === null || dateKey < archivedOn`.
- Date-only `yyyy-mm-dd` string comparisons on both sides keep server and
  browser renders consistent.
- `isHabitEligibleInRange` keeps using `days.some(isHabitEligibleOn)`, so a
  range includes an archived habit only when at least one visible day predates
  its archive week.

Consequences across the existing progress helpers (they all already check
`isHabitEligibleOn` or use eligibility-driven periods):

- Past weeks/months include archived habits with their normal targets and
  completions.
- The archive week and later dates contribute **zero** target shares and no
  completed counts, so existing completed rows in the archive week stay stored
  but hidden.
- Current-week home progress and calendar progress exclude archived habits from
  the archive week onward.
- Restoring sets `archivedOn` back to null, immediately making the habit active
  again with all stored history and targets eligible.

## Active vs archived surfaces

- **Active habit** means `archivedOn === null`.
- **Calendar** (`/calendar`): loads all habits (active and archived) from
  `initialData`.
  - `rangeHabits` continues to be filtered by `isHabitEligibleInRange`, so past
    weeks show archived rows and the archive/current/future weeks do not.
  - In a month or last-15 range that spans the archive week, an archived habit
    row is shown for its eligible pre-archive days and cells on/after
    `archivedOn` render empty (no checkbox), matching existing pre-creation
    cell behavior.
  - Archived rows show an "Archived" badge; checkboxes on their eligible past
    days stay toggleable.
  - Archived rows cannot be dragged/reordered. Active reordering ignores
    archived habits and leaves their stored order untouched.
  - Row action menu for active habits contains Edit, Notes, Milestones, and
    **Archive**; archived rows show **Restore** only. Neither menu has a Delete
    item.
  - Toolbar gets an **Archived habits** button with the archived count. It opens
    a dialog listing archived habits (name, category, "Archived week of …"
    label, and a Restore button per row). Empty state when none. Store updates
    reflect immediately. The dialog has no delete control or permanent-delete
    confirmation.
- **Home dashboard** (`/`): filters to active habits for the greeting progress
  label, Today check-in, Your habits list, weekly progress rate, and habit
  count. If only archived habits exist, home behaves as having no active habits
  for these sections.
- **Calendar greeting** (`Greeting`): counts only active habits and today's
  completions for active habits.
- **Planner** (`/planner`): new-task habit picker offers active habits only.
  Edit-task picker offers active habits plus the task's current habit labeled
  "(archived)" when that habit is archived, so an existing link is preserved.
  Task rows continue to resolve names from the full habits list.
- **Milestones index** (`/habits`): lists active habits only. Existing milestone
  URLs for an archived habit still load if reached directly.
- **Analytics** (`/analytics`): loads all habits and uses eligibility-aware
  progress math.
  - Active Habits summary card counts active habits only.
  - Past selected periods, day scores, heatmap cells, monthly chart, and
    consistency windows keep archived history for eligible dates.
  - Per-Habit Completion for the selected week/month omits habits whose target
    for that period is zero (so archived habits only appear for periods
    overlapping their eligible history).
  - Streaks keep the archived habit's best streak and compute its current streak
    through its last eligible day (the day before `archivedOn`) rather than
    treating post-archive days as misses.
  - Habit Stability treats the archive week as the excluded current week for
    archived habits (equivalently anchoring at the archive week's Saturday, so
    its trailing 12 completed weeks still include the final fully eligible week
    and post-archive weeks are not counted as zero completion weeks).

## API

### Contract

- `HabitDto` (API and duplicated web contract) adds
  `archivedOn: string | null` as a `yyyy-mm-dd` date or null.
- API mapper maps `habit.archivedOn` with the existing date-key helper;
  `null` stays `null`.
- All existing habit reads (`GET /habits/initial-data`, analytics overview via
  `HabitsService.getInitialData`, planner page habit load) include archived
  habits with `archivedOn` populated so past calendar/analytics work.

### Endpoints

Follow the existing content archive/restore pattern:

- `POST /habits/:id/archive` → `{ success: true, habit: HabitDto }`
  - Scoped to `userId`; unknown/foreign id → 404.
  - If already archived, return the existing habit unchanged (idempotent; does
    not move the archive week).
  - Otherwise set `archivedOn` to the Saturday start of the current UTC week.
- `POST /habits/:id/restore` → `{ success: true, habit: HabitDto }`
  - Scoped to `userId`; unknown/foreign id → 404.
  - Sets `archivedOn = null` and places the habit at the end of the user's habit
    order (next `sortOrder` after the current maximum).
  - Restoring an already-active habit returns it unchanged (idempotent; does not
    reorder).
- Validation uses the existing `idSchema` param pipe and guard/middleware
  conventions. No request body is required.
- There is **no** `DELETE /habits/:id` endpoint: the route and service method
  were removed. Archive/restore are the only habit lifecycle endpoints, and
  account deletion/database cascades are unaffected.

### Web API client and store

- Add archive/restore paths and client methods; return type carries the updated
  habit.
- `Habit` type adds `archivedOn: string | null`.
- Zustand habit store adds optimistic `archiveHabit(id)` and `restoreHabit(id)`
  actions with rollback and error rethrow, matching existing actions. The
  server response replaces the optimistic habit so the stored `archivedOn`
  matches the server's effective week and restore order.
- The former `apiPaths.habits.delete` path, `habits.delete` client method, and
  `deleteHabit` store action are removed; no web code issues a habit DELETE.
- Existing `addHabit` creates with `archivedOn: null`; `reorderHabits` leaves
  archived habits untouched.

## UI details

- Archive confirmation copy states that history is kept, the habit hides
  starting this week and stays visible in previous weeks, and it can be restored
  from Archived habits.
- Archived habits list dialog shows archived habits with a Restore button per
  row and no delete control; its description says a habit can be restored to be
  tracked again.
- Neither the active nor the archived row menu contains a Delete item; the
  archived menu contains Restore only.
- Use existing shadcn `Dialog`, `Button`, `ConfirmDialog` (archive flow only),
  `DropdownMenu`, badges/icons, and toast conventions; support dark mode and
  responsive layout.
- Archived habit rows in the calendar display a small "Archived" badge and no
  drag handle interaction.
- Mobile readability for archived rows: the name container uses the available
  width (`flex-1 min-w-0`) and the name truncates; below the `sm` breakpoint the
  `(target)` badge is hidden on archived rows and the Archived badge wraps to a
  second line beneath the name, so the name keeps most of the ~156px cell
  content width at 360px. At `sm` and up the name, target, and Archived badge
  share one line as before. The Archived badge and name are never removed.

## Constraints and security

- Every archive/restore/read query filters by `userId` (the removed delete
  route was user-scoped until its removal).
- No Prisma in the web app; no server actions for mutations; API ESM `.js`
  imports; multi-step writes use `$transaction` where needed.
- Migration-first for schema changes: the archive feature added one migration;
  never edit historical migrations. The deletion-removal follow-up changes no
  schema and adds no migration, and must not edit Prisma relation cascades.
- Existing completion, schedule, topic, milestone, and planner task rows are not
  modified by archiving.
- No change to RLS policies required; new column inherits the row policy.

## What's left to the builder

- Exact helper names/locations in `habit-progress.ts`/`habit-analytics.ts` and
  how `ProgressHabit` carries `archivedOn`.
- Component extraction and styling for the archived habits dialog and archive
  confirmation dialog, exact microcopy, badge styling, and toast text.
- How the calendar row/DnD code represents archived rows and which active ids
  are sent to `reorderHabits` for partial visible ranges.
- How Per-Habit chart omits zero-target habits while keeping stable chart keys.
- Whether `HabitForm`/other surfaces need any disabled state for archived
  habits (normally unreachable from active UI).
- Test file organization and fixture details.

## Verification

- New migration adds nullable `archived_on date`; `prisma migrate status`
  applies cleanly and existing habits remain active.
- API unit tests cover: archive sets current UTC week Saturday, returns updated
  habit, is user-scoped, idempotent; restore clears `archivedOn`, appends to
  end of order, is user-scoped and idempotent; initial data includes archived
  habits with `archivedOn`; mapper formatting; controller delegation.
- Web tests cover: `isHabitEligibleOn` archived cutoff (last eligible day is
  day before `archivedOn`, archive week onward false); `isHabitEligibleInRange`
  past week true / archive week false / spanning range true; `computeRangeRate`
  and `computeHabitPeriodMetric` include archived history in past periods and
  exclude zero target in archive week; eligibility affects streak/stability
  anchors; contract/type tests see `archivedOn`.
- `npm run lint`, `npm run test`, `npm run build`, and `npm run db:status`
  pass/report cleanly.
- Deletion-removal check: no `deleteHabit`, `habits.delete`,
  `DELETE /habits/:id`, or "Delete habit" reference remains in app code, the
  Postman collection, or current docs (historical plans older than this feature
  may still mention it); the API unit/controller specs cover reordering and
  notes scoping without a delete case, and the web API-client error test uses
  another DELETE endpoint (`planner.deleteTask`).
- Manual behavior check: archive an active habit with completions in previous
  weeks → disappears from today/home/current calendar week/active counts/planner
  new-task picker/milestones index; previous calendar weeks still show it with
  checkboxes and counters; Archived habits button lists it with Restore only;
  neither row menu nor the dialog offers Delete; restore brings it back active
  with all history intact; at 360px the archived row name stays readable with
  the Archived badge wrapped below it.

## Success measures

- Archiving removes a habit from active tracking without losing any past
  calendar/analytics history.
- Past calendar weeks continue to display the archived habit and its
  completions accurately.
- A user can find archived habits and restore one with its entire history
  intact.
