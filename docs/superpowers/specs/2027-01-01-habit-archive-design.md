# Habit Archive — Design

**Date:** 2027-01-01
**Status:** Approved

## Intent

Users adjust their habits over time (for example at the new year): some habits
stop being relevant, others are added. Today the only way to stop tracking a
habit is **Delete**, which permanently cascades away all of its completions,
schedule history, and topics. The user wants to keep that history, hide the
habit from active tracking starting with the week it is archived, keep it
visible in past calendar weeks, and be able to see archived habits and restore
them later.

## Goals

- Add an **Archive habit** action that preserves all completions, schedule
  history, notes, topics/milestones, and planner task links.
- An archived habit is hidden from active lists starting in the **Saturday–Friday
  week containing the archive date** (the "archive week").
- The archive week and every later week treat the habit as ineligible: no
  calendar checkboxes, no target share, no active-habit counts.
- All weeks **before** the archive week continue to show the archived habit in
  the calendar with its usable history and correct progress/analytics.
- Provide an **Archived habits** list on the calendar page with **Restore** and
  permanent **Delete** actions.
- Keep permanent Delete available for both active and archived habits.

## Non-goals

- Deleting, hiding, or mutating completion rows when archiving.
- Per-date partial-week archiving: the whole archive week is hidden.
- Archiving from the home dashboard or planner; archiving lives on the calendar
  habit actions.
- Automatic archive after inactivity, archive reminders, or archive schedules.
- Editing an archived habit while it is archived (restore first, then edit).
- New analytics charts or screens dedicated to archived habits.
- Changing how permanent Delete works (it still cascades and warns).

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

## Decisions

Confirmed by the user:

- Keep history; hiding is the point of archive.
- Hidden starting the archived date's week; all previous weeks still show the
  habit in the calendar.
- An archived habits list must be available.

Proposed (my calls, open to correction):

- **`archived_on` is a date, not a timestamp.** It stores the Saturday that
  starts the archive week, matching how `habit_schedules.starts_on` stores the
  Saturday a weekly-target change takes effect. The archive week is determined
  with the same server UTC Saturday rule used by weekly-target updates.
- **Archived is derived from `archivedOn !== null` for active lists.** No
  separate archived flag or deleted state.
- **The Archived habits list lives on the calendar page**, opened from a toolbar
  button showing the archived count. Calendar is the habit management surface
  where create/edit/delete live.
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
related rows are deleted or updated by archive. Existing cascades on permanent
Delete stay unchanged.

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
  - Row action menu for active habits adds **Archive**; archived rows show
    **Restore** and **Delete** only.
  - Toolbar gets an **Archived habits** button with the archived count. It opens
    a dialog listing archived habits (name, category, "Archived week of …"
    label, Restore button, permanent Delete with confirmation). Empty state when
    none. Store updates reflect immediately.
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
- Permanent `DELETE /habits/:id` behavior is unchanged.

### Web API client and store

- Add archive/restore paths and client methods; return type carries the updated
  habit.
- `Habit` type adds `archivedOn: string | null`.
- Zustand habit store adds optimistic `archiveHabit(id)` and `restoreHabit(id)`
  actions with rollback and error rethrow, matching existing actions. The
  server response replaces the optimistic habit so the stored `archivedOn`
  matches the server's effective week and restore order.
- Existing `addHabit` creates with `archivedOn: null`; `reorderHabits` leaves
  archived habits untouched.

## UI details

- Archive confirmation copy states that history is kept, the habit hides
  starting this week and stays visible in previous weeks, and it can be restored
  from Archived habits.
- Archived habits list dialog shows archived habits with restored-able rows and
  a permanent-delete confirmation that warns history will be lost.
- Use existing shadcn `Dialog`, `Button`, `ConfirmDialog`, `DropdownMenu`,
  badges/icons, and toast conventions; support dark mode and responsive layout.
- Archived habit rows in the calendar display a small "Archived" badge and no
  drag handle interaction.

## Constraints and security

- Every archive/restore/read/delete query filters by `userId`.
- No Prisma in the web app; no server actions for mutations; API ESM `.js`
  imports; multi-step writes use `$transaction` where needed.
- Migration-first: edit `prisma/schema.prisma`, add one new migration; never
  edit historical migrations.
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
- `npm run lint`, `npm run test`, and `npm run build` pass.
- Manual behavior check: archive an active habit with completions in previous
  weeks → disappears from today/home/current calendar week/active counts/planner
  new-task picker/milestones index; previous calendar weeks still show it with
  checkboxes and counters; Archived habits button lists it; restore brings it
  back active with all history intact.

## Success measures

- Archiving removes a habit from active tracking without losing any past
  calendar/analytics history.
- Past calendar weeks continue to display the archived habit and its
  completions accurately.
- A user can find archived habits and restore one with its entire history
  intact.
