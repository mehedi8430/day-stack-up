# DayStackUp — Docs

## Purpose

A full-stack personal productivity system. Build consistent habits, track progress from the Home dashboard and habit calendar, plan concrete tasks with priorities, Deep Work tags, optional habit links, and focus timers, break larger goals into milestones, attach notes and goals, configure work targets and account preferences, and review trends in Analytics. Multi-user support with per-user data isolation (explicit `userId` scoping in every query, with Postgres Row Level Security as defense-in-depth).

## Complete Feature List

### 1. Authentication & Accounts
- **Email/password signup, login, and logout** via Supabase Auth (`/signup`, `/login`, logout in header)
- **Google signup and login** through Supabase Auth, with a callback that preserves safe local return paths
- **Session endpoint** `/api/auth/session` for checking the current user
- **Protected routes** — `apps/web/src/proxy.ts` redirects unauthenticated visitors to `/login` for `/calendar`, `/analytics`, `/settings`, `/content*`, and `/habits*`. Pages and layouts also enforce auth server-side (`requireUser()` on Settings and the Content layout, explicit redirects on `/planner` and `/habits`, and 401 responses from the API). `/` shows the public landing page to signed-out visitors and the Home dashboard to signed-in users
- **Auth layout redirect** — logged-in users visiting `/login` or `/signup` are sent back to `/`
- **API token verification** — the NestJS API verifies Supabase access tokens on every private endpoint; missing, malformed, and expired tokens receive 401
- **Local user bootstrap** — login/signup call the guarded `POST /api/auth/local-bootstrap`, which derives the user from the verified token and only writes to the local `auth.users` stub when `LOCAL_AUTH_BOOTSTRAP=1`
- **Multi-user isolation** — runtime isolation uses explicit `userId` filters in every API query; RLS policies on every table remain defense-in-depth

### 2. Home Progress Dashboard (`/`)
- **Weekly overview** — target-aware progress against the week's habit targets,
  completed target-days through today, and a level badge based on weekly
  progress; see [Home & Analytics Progress](./analytics-progress.md)
- **Daily check-ins** — toggle today's habits directly from the dashboard
- **Habit cards** — weekly target progress and achievement level for each habit
- **Quick links** — Calendar, Planner (tasks + focus timer), Milestones, Analytics, and Settings
- **Weekly achievement link** — opens the Milestones hub
- **Responsive navigation** — compact bottom navigation on mobile and full navigation on larger screens; the existing project typography is retained

### 3. Habit Calendar (`/calendar`)
- **Range grid view** — switch between Week (Saturday-to-Friday calendar weeks; every week covers exactly 7 days, weeks may span a month boundary, and the current week is the default), Month (calendar month), and Last 15 days (rolling window ending today); every view has previous/next navigation, Month has a "Today" jump, and Week has a "This week" jump; habits appear only from their creation date, and pre-creation dates cannot be checked; habits are rows and days are columns with sticky first/last columns
- **Range progress bar** — overall achievement for the elapsed part of the visible range, weighted by each habit's weekly target, trimmed to its creation date, and replayed across target changes; shows the percentage-point change versus the previous equivalent period and the achieved percentage (bars cap at 100%, labels may exceed it)
- **One-click completion toggle** per habit/day, rendered as category-colored `HabitCheckbox` cells
- **Drag-and-drop habit reordering** (dnd-kit) with a dedicated grip handle
- **Per-habit done counter** — shows completed days against the scheduled days for the visible range, proportionally weighted by each eligible date's effective weekly target and trimmed to the habit's creation date; historical ranges keep the target that was in effect then, and the counter turns green when completions cover the rounded scheduled count
- **Today highlighting** — today's column and header are visually highlighted
- **Responsive layout** — column widths adapt to mobile and desktop
- **Empty state** — friendly prompt to add the first habit when there are none

### 4. Habit Management
- **Add habit** with name, a color-coded **category** (Health, Mind, Work, Fitness, Other), an optional written **goal**, and a **weekly target** (*Every day* = 7, or 1–6 days per week for goals like "exercise 5 days a week")
- **Edit habit** — update name, category, goal, and weekly target from the calendar row; a target change is recorded in `habit_schedules` effective from the start of the current Saturday–Friday week, while earlier weeks retain their previous target
- **Archive habit** — the only way to stop tracking a habit; archiving keeps all completions, schedule rows, notes, milestones, and planner links. The habit is hidden from the archive week (the Saturday–Friday week containing the archive date) onward — no checkboxes, target share, or active counts — while it stays visible and checkable in earlier calendar weeks with its history intact
- **Restore habit** — archived habits appear in the calendar's Archived habits dialog with their archive week; restoring clears the archive marker, appends the habit to the end of the active order, and makes all of its history active again. Habits cannot be permanently deleted from the app

### 5. Habit Notes
- **Notes dialog** — open by clicking the habit name or from the habit row's three-dot menu
- View, add, and edit free-form notes per habit
- Notes are stored on the `habits` table (migrated from per-completion notes)

### 6. Milestones (per-habit sub-pages)
- **Milestone hub** (`/habits`) — responsive overview of habits showing the name, category, and goal; each entry links to its milestone manager
- **Per-habit milestone manager** (`/habits/[habitId]/milestones`):
  - Displays the habit's **goal** at the top (with a link to set it from the calendar if missing)
  - **Add / edit / delete milestones** with title, **start date**, **target date**, **details**, and **resources**
  - **Milestone statuses**: planned, in_progress, done, skipped (inline status select, color-coded badges)
  - **Drag-and-drop milestone reordering**
  - **Detail view dialog** — full read view of details and resources with an edit shortcut
  - Back navigation to the Home dashboard

### 7. Daily Planner (`/planner`)
- **Day-by-day navigation** — previous/next day arrows and a center button showing Today / Tomorrow / Yesterday / date
- **Quick-add task form** — title and **start time** are always visible; **Add details** reveals **priority** (low / medium / high), optional **habit** link, **Deep Work** toggle, and notes. Press Enter to add quickly. Log actual minutes worked later from the task editor.
- **Status workflow** — status button cycles planned → in_progress → done (the data model also supports skipped); **move to tomorrow** and **move to yesterday** actions shift a task one day relative to its own date (move to yesterday is hidden on today's tasks). Move controls are hidden for done/skipped tasks or tasks with logged time, and delete is hidden for done tasks. The API rejects moves for tasks with logged minutes or an unfinished focus session, rejects deletes while a focus session is unfinished, and resets a moved task's status to planned.
- **Time-based task ordering** — scheduled tasks appear by start time, followed by unscheduled tasks
- **Edit task dialog** — update title, start time, actual minutes worked, priority, **Deep Work** flag, linked **habit**, and notes
- **Task-row badges** — priority badge, plus a violet **Deep Work** badge when flagged and a linked-habit chip showing the habit name with its category color when linked
- **Deep Work and linked-habit rules** — each task may be marked Deep Work independent of priority and linked to at most one habit. Marking a task done (status update or focus finish with **Mark this task as done**) syncs a completion for the linked habit on the task's date with `source = 'task'` unless a manual completion already exists. Manual habit completions stay `manual` and are never overwritten or removed by task sync. Un-doing, unlinking, re-linking, moving, or deleting a task removes the old task-sourced completion only when no other done task links the same habit and date; a manual completion remains. Moving a linked done task resets it to planned and does not complete the habit on the new date. Auto-completion has no habit-creation-date restriction; progress calculations still ignore dates before creation.
- **Deep Work Focus** — pressing **Focus** on a Deep Work task starts or resumes its session and opens the Pomodoro preset dialog. Normal tasks start/resume plain count-up focus. The dialog opens after confirming a switch from another running task, and a failed start does not open it.
- **Delete task** — confirmation dialog before removal
- **Summary sidebar** — completed count (`X/Y`), remaining tasks (planned or in progress), and actual time logged across the selected day's tasks
- Footer note reminding that time blocks are guidance
- **Weekly planner strip** — a collapsible strip for the Saturday-to-Friday
  week containing the selected date (always 7 days; weeks may cross a month
  boundary) opened from the "Weekly planner" button. Each day
  previews up to 3 of its tasks; selecting a day opens it below, and its
  "Add task" button selects that day and focuses the shared quick-add form.
  Includes week navigation (prev / next / this week)

#### Focus timer

The planner timer is a task-linked work timer. Start it from the **Focus** control on any task that is not done or skipped; for Deep Work tasks, that control also opens the Pomodoro preset dialog. The same session powers the task-row controls, the floating timer bar, and the Pomodoro dialog.

- **Task-row controls** — start, pause/resume, and finish the timer inline from the task list. The active row shows its tracked time, and these controls always mirror the floating bar's state.
- **Deep Work tasks** — the task-row **Focus** button starts or resumes the task's session and opens the Pomodoro setup dialog. Pomodoro is not enabled automatically: choose **Classic** or **Long focus** and press **Start Pomodoro**; until then the session is a running count-up timer. Closing the setup dialog without starting leaves the session running in count-up mode. Normal tasks keep plain count-up focus. If another task is running, the switch confirmation appears first; confirming still opens the Pomodoro dialog for the Deep Work task, while cancelling leaves the current timer unchanged. A failed start does not open the dialog.
- **Floating timer bar** — stays visible across pages while a session exists. On mobile it docks above the bottom navigation; on desktop it sits bottom-right. It shows the timer status, the focused task title (linking back to that task's planner date), the elapsed time (or Pomodoro countdown), a phase-progress ring/bar, a highlighted **Pomodoro** button, and **Pause/Resume** and **Finish** actions. Running sessions are emerald; paused and break states are amber. The Pomodoro button carries a `+` badge until Pomodoro is enabled. Drag the bar by its body (mouse or pen) to place it anywhere in the viewport; the position is remembered on that browser and clamped back into view when the window resizes. Touch screens keep the default dock so the bar does not block page scrolling.
- **Count-up behavior** — **Pause** freezes the clock, **Resume** continues from the accumulated time, and **Finish** asks for confirmation showing the tracked total. Finishing saves the time and offers an optional **Mark this task as done** checkbox; task completion and timer state remain separate. Marking a linked task done here also completes its linked habit for the task date using the linked-habit sync rules above.
- **Persistence** — elapsed time comes from saved timestamps, not a client-only counter. Pausing, finishing, switching tasks, and a 60-second heartbeat fold completed whole minutes into the task's `duration_minutes`, so reloads and navigation never lose tracked time. Those logged minutes drive the planner summary and Analytics time-worked totals.
- **One timer at a time** — only one focus session runs per user, and only one unfinished session exists per task. Starting a different task while one is running asks for confirmation, pauses the previous session, and preserves its time; starting the same task again resumes its session instead of creating a duplicate.
- **Pomodoro setup** — open the Pomodoro dialog from the timer bar's **Pomodoro** button or from a Deep Work task's **Focus** button. Choose **Classic** (25-minute focus, 5-minute break, 15-minute long break) or **Long focus** (50-minute focus, 10-minute break, 30-minute long break) and press **Start Pomodoro** on the current task-linked session. Pomodoro does not create a separate timer.
- **Pomodoro session** — the dialog shows the current phase, a large countdown, phase progress, total completed focus sessions, and the position in the current four-session cycle. It provides **Pause/Resume**, **Skip break** during breaks, **Take a break now** during focus, and **Switch to count-up timer**; a completed break offers **Start next focus**.
- **Pomodoro rules** — a completed focus interval is followed by a short break, with a long break after every four completed focus intervals. **Take a break now** ends the focus interval early and counts it as completed, but only the actual focus time is recorded. Breaks never add to the task's tracked work time. Phase, remaining time, cycle count, and the chosen preset persist across reloads.
- **Pomodoro completion alerts** — when a focus interval completes and transitions to a break with a higher completed count, the app can show a browser desktop notification titled "Pomodoro complete" with the focus duration and task title and can play a soft two-tone chime. Completion delivery is deduplicated by session and completed focus count for the page lifetime.
- **Notification and sound preferences** — desktop notifications and completion sound are controlled separately in Settings and default to enabled. Desktop delivery requires the notification preference and browser permission granted; the chime requires only the sound preference. Preferences live in browser `localStorage`; browser permission remains separate and browser-owned, and no notification state or history is stored by the API or database.
- **Permission prompt and Settings controls** — signed-in users see a one-time permission dialog when browser permission is `default` and the prompt has not been seen. The dialog never requests permission automatically: **Enable notifications** asks the browser, while **Not now** or dismissing disables the notification preference and marks the prompt seen. A denied permission response also disables the app notification preference. Settings shows browser support and permission status, lets users request permission (disabled when unsupported or already allowed), and offers **Test alert** with separate desktop notification and completion sound switches.
- **Switch to count-up** — **Switch to count-up timer** turns Pomodoro off without ending the focus session. The task keeps its tracked time and continues as a normal count-up timer; switching during a break resumes the task as a count-up session.
- **Data** — sessions live in `focus_sessions` with status, timestamps, accumulated/reported seconds, and Pomodoro phase state. Every query is scoped to the authenticated user; completed sessions remain as history.

### 8. Analytics Dashboard (`/analytics`)
- **View tabs** — Month / Week / Year, with year navigation arrows in year view
- **Summary cards**:
  - Completion % (weekly, monthly, or yearly) against eligible target-days
  - Achievement level badge for the selected period's completion rate
  - **30-day consistency** compared with the previous 30 days
  - Active habit count
  - **Time Worked** — user-configurable daily hours and weekly qualifying-day goals (default 8 hours and 5 days); monthly logged hours, qualifying workdays, and average time per logged day; charts group by day, Saturday–Friday week, or month and support Bar/Line toggles; week view can switch between daily bars and the last 52 weekly bars, and year view can switch between weekly and monthly bars
  - **Deep Work summary** — the Time Worked card shows total logged Deep Work minutes for the elapsed days in the selected period and their rounded share of total logged time (`round(deepWorkMinutes / totalMinutes × 100)`; when total logged time is zero, the card shows "No time logged yet"). Deep Work minutes come from tasks marked Deep Work and their task `duration_minutes`; they are a subset of total logged time, not an additional total.
  - **Monthly Completion chart** (year view) — monthly completion against each month's eligible target
  - **Per-Habit Completion bar chart** — color-coded by category, compared with each habit's eligible target
  - **Daily Score chart** — daily completions compared with eligible target shares; switch between Bar and Line views
  - **Streaks panel** — all-time current and best streaks per habit
  - **Habit Stability panel** — a habit selector displays one weekly
    completion sparkline at a time across up to 12 completed Saturday–Friday
    weeks, excluding the current and creation weeks
  - **Yearly Heatmap** (GitHub-style) — shown in Year view, with completion density against eligible target shares, tooltips and a less/more legend
  - **Target-aware summaries** — weekly, monthly, and yearly rates honor habit creation dates and effective-dated weekly targets, using the same calculations as the Home dashboard and calendar
  - **Month/Week navigation** — prev/next controls in Month and Week views to filter analytics data by any month or Saturday-to-Friday week
- Empty state when no habits exist yet
- Calculation details: [Home & Analytics Progress](./analytics-progress.md)

### 9. Settings (`/settings`)
- **Personal information** — update an optional profile name (up to 80 characters), upload or remove a profile picture (JPEG, PNG, WebP, or GIF up to 2 MB; stored in `profile_avatars` and served through the authenticated avatar route), and choose an IANA timezone. The timezone defaults to the browser-detected zone when unset and is stored in `user_settings` key `profile`.
- **Email** — change the sign-in email through Supabase; a confirmation link is sent and the current email remains active until the change is confirmed.
- **Password** — change password after confirming the current password; the new password must be at least 6 characters and different from the current one.
- **Work goals** — configure daily target hours in 15-minute increments (15 minutes–24 hours) and minimum qualifying days per week (1–7); weekly hours target is calculated automatically as daily target × qualifying days
- **Notifications** — independently enable or disable desktop notifications and the completion sound for finished Pomodoro focus phases, view browser permission status (not requested, allowed, blocked, or unsupported), request permission, and send a test alert. Preferences and the prompt-seen flag are stored in browser `localStorage`; browser permission is separate and browser-owned. A denied permission response disables the app notification preference; unsupported, denied, and revoked permission states show guidance and never attempt a desktop notification. The API and database store no notification preferences, prompt state, or history.
- **Extensible per-user settings storage** — JSON settings are stored by key (`work-goals`, `profile`) in `user_settings` with authenticated user scoping and RLS policies
- The Settings page is organized into Account (personal information, email, password) and Preferences (work goals, notifications) sections

### 10. Content Tracker (`/content`)
- **Overview:** see this week's published versions and goal, scheduled work for the next seven days, and reviews that are due
- **Idea inbox:** capture an idea before choosing a channel, with an optional brief, pillar, evidence note, and evidence links
- **Already published content:** add an idea and its published channel version in one step with the title, channel, published date, and post URL
- **Channel versions:** prepare a separate draft for each channel, save it explicitly, and prevent an older draft from silently replacing a newer one
- **Workflow:** move versions through Selected, Draft, Review, Scheduled, Published, and Analyzed, with date and link checks at the appropriate stages
- **Board and calendar:** find versions by stage or date, using the planned date before publication and the actual date afterward
- **Results and learning:** record optional publication metrics, checklist reminders, and a learning note for each version
- **Content settings:** manage channels, pillars, and ordered checklist reminders, with archive and restore controls
- **Time zones:** when a planned or actual date is set, the version stores the effective time zone (profile time zone when set, otherwise the browser-supplied IANA time zone); setup, weekly goals, overview, and calendar use that same effective time zone to resolve today's date and week boundaries
- **Privacy and publishing:** content belongs to the signed in account; the tracker records publication details but does not post content for you
- For a step by step introduction, see [Content Tracker Guide](./content-tracker-guide.md)

### 11. UI / UX
- **Dark & light mode toggle** — persisted in localStorage, respects system preference, with a flash-of-wrong-theme prevention script
- **Optimistic updates** — instant UI feedback with rollback on error (Zustand store)
- **Toast notifications** (Sonner) for success/error feedback
- **New-user discovery** — a dismissible getting-started checklist on Home, a what’s-new banner for returning users, and a “How DayStackUp works” guide in the account menu
- **Tooltips** for dates and actions
- **shadcn/ui components** (Radix primitives) styled with Tailwind CSS v4
- Responsive, accessible dialogs, form validation, and aria labels throughout

### 12. Data Layer (Prisma schema + migrations)
- **Schema source of truth** — `prisma/schema.prisma`; migration history lives in `prisma/migrations/` (the old `supabase/migrations/` was removed)
- **Runtime data access** — the **Prisma Client** (`@prisma/client` with the `@prisma/adapter-pg` driver adapter) is used only inside the NestJS API. Supabase is used for authentication; the web app talks to the API with a bearer token.
- Tables:
  - `habits` — id, user_id, name, category, sort_order, goal, notes, weekly_target (1–7, default 7), archived_on (nullable date), timestamps; archive/restore only, no permanent delete
  - `completions` — id, user_id, habit_id, date, completed, source (`manual` / `task`, default `manual`), timestamps; UNIQUE(habit_id, date)
  - `habit_schedules` — id, user_id, habit_id, starts_on, weekly_target, created_at; UNIQUE(habit_id, starts_on); effective-dated weekly-target history
  - `daily_planner_tasks` — id, user_id, title, date, start_time, duration_minutes, priority, status, notes, position, is_deep_work (boolean, default false), habit_id (nullable FK → habits with ON DELETE SET NULL), timestamps
  - `focus_sessions` — id, user_id, task_id, status (`running` / `paused` / `completed`), started_at, segment_started_at, ended_at, accumulated_seconds, reported_seconds, pomodoro_enabled, pomodoro_phase (`focus` / `short_break` / `long_break`), pomodoro_phase_ends_at, pomodoro_remaining_seconds, pomodoro_focus_minutes, pomodoro_short_break_minutes, pomodoro_long_break_minutes, pomodoro_completed_count, timestamps; session history is stored separately from tasks, and task `duration_minutes` remains the aggregate used by analytics
  - `habit_topics` (milestones) — id, user_id, habit_id, title, status, start_date, target_date, details, resources, sort_order
  - `user_settings` — user_id, key, value (JSONB), updated_at; composite primary key (user_id, key)
  - `profile_avatars` — user_id (primary key), mime_type, data (bytea, up to 2 MB), updated_at
  - Content tables (`content_ideas`, `content_pillars`, `content_channels`, `content_checklist_items`, `content_channel_versions`, `content_weekly_goals`, all with RLS) — ideas store evidence links in JSONB; versions store checklist and metric snapshots in JSONB plus a per-user creation key for idempotent bulk creation; version relations use same-account composite foreign keys and a trigger enforces same-account idea pillars
- **Browser-only notification state** — Pomodoro notification/sound preferences and the prompt-seen flag live in browser `localStorage`; browser permission is browser-owned, and the database stores no notification preferences or history
- **RLS enabled on all tables** with full CRUD policies scoped to `auth.uid()`, shipped as guarded raw SQL in the migration set (Prisma cannot model RLS or CHECK constraints)
- **CHECK constraints** on `priority`, `status`, and `duration_minutes` (`status`/`priority` stay `String` columns, not Prisma enums), completion `source` (`manual` / `task`), habit and schedule `weekly_target` (1–7), profile-avatar MIME type and size (1 byte–2 MB), plus focus-session status, non-negative seconds, segment/status, and completed/ended-at consistency
- Partial unique indexes allow at most one `running` focus session per user and one unfinished session per task
- `user_id` foreign keys reference `auth.users(id) ON DELETE CASCADE` (Supabase-managed `auth` schema; stubbed locally for Docker Postgres)
- Indexes on foreign keys and ordering columns
- Because the app connects through a privileged database role, **runtime user isolation is enforced by explicit `userId` filters in every Prisma query**; the RLS policies remain in place as defense-in-depth

### 13. NestJS API
- **Health endpoints** — `GET /api/health` (liveness) and `GET /api/health/database` (read-only PostgreSQL readiness) are served by the NestJS API on port 3001
- **Authentication** — Supabase access tokens are verified in the API; a guard attaches the current user, and private endpoints reject missing, malformed, or expired tokens with 401
- **Auth endpoints** — `GET /api/auth/me` returns the verified user; `POST /api/auth/local-bootstrap` is guarded and only writes the local `auth.users` stub when `LOCAL_AUTH_BOOTSTRAP=1`
- **Endpoint groups** — habits/completions/archive/restore (`/api/habits`), planner tasks including reorder/move and linked-habit fields (`/api/planner`), milestones (`/api/milestones`), settings for work goals, profile, and avatar upload/read/delete (`/api/settings`), focus sessions and Pomodoro actions (`/api/focus`), analytics overview (`/api/analytics`), and content tracking (`/api/content`) are under `/api`; Swagger docs are at `/api/docs`
- **No notification API** — Pomodoro notification/sound preferences, prompt state, browser permission, and delivery are browser-only; there are no notification endpoints or stored notification history
- **Validation** — Zod schemas validate request bodies, params, and queries through `StandardSchemaValidationPipe`; the web client reuses the inferred request/response types
- **Web API clients** — `serverApi` is used by server components; `browserApi` calls the same endpoints through the same-origin `/backend` rewrite. Both forward the Supabase access token and never contain Prisma code. Shared transport and error handling live in `apps/web/src/lib/api/request.ts`, endpoint paths in `apps/web/src/lib/api/paths.ts`, and resource methods in `apps/web/src/lib/api/modules/`; `apps/web/src/lib/api/client.ts` composes them for both adapters.
- **Architecture demo** — `/architecture-demo` in the web app makes a server-side request to the liveness endpoint
- **Shared database access** — the API reuses the root Prisma schema through `@prisma/client` and `@prisma/adapter-pg`; every product query is scoped by the authenticated `userId`, and the readiness check runs `SELECT 1` without modifying data
- The API does not run migrations, does not need a service role key, and does not introduce another authentication provider

## Tech Stack

| Layer | Tech |
|---|---|
| Framework | Next.js (App Router), React 19, NestJS |
| Language | TypeScript |
| Database & Auth | Supabase (Postgres + Auth) |
| Data access | Prisma Client (`@prisma/client` + `@prisma/adapter-pg`, API only) |
| Schema & migrations | Prisma (`prisma/schema.prisma`, `prisma/migrations/`) |
| State | Zustand (client/UI state) · TanStack Query (server mutations) |
| Styling | Tailwind CSS + shadcn/ui |
| Charts | Recharts |
| Drag & Drop | dnd-kit |
| Dates | date-fns |

## Project Structure

```
apps/
├── web/
│   ├── src/
│   │   ├── app/       # Pages, auth routes, and API-backed UI
│   │   ├── components/
│   │   ├── lib/
│   │   └── stores/
│   └── public/
└── api/
    └── src/           # NestJS API; auth, feature endpoints, and shared Prisma access
prisma/
├── schema.prisma      # Schema source of truth
└── migrations/        # Existing migration history
```

## How It Works

1. User signs up/logs in → **Supabase Auth** handles sessions; protected app routes redirect unauthenticated visitors to `/login` (while `/` shows the landing page or the signed-in Home dashboard)
2. Server components read through a server-side API client; browser mutations call the same API through a same-origin rewrite with the Supabase access token attached
3. Habits are stored in `habits`, completions in `completions`, weekly-target history in `habit_schedules`, planner tasks in `daily_planner_tasks`, focus sessions in `focus_sessions`, milestones in `habit_topics`, per-user preferences in `user_settings`, and profile pictures in `profile_avatars`
4. Mutations go Browser/Server API client → NestJS endpoint → Prisma Client → Postgres, with per-user scoping at every query. Planner/focus task writes also sync linked-habit completions inside the same transaction
5. The Zustand store holds client/UI state with optimistic updates and rolls back on error; TanStack Query manages server-state mutations in components that call the API directly
6. Analytics are computed by the authenticated API overview endpoint from completion and planner data using date-fns
7. The NestJS API shares the Prisma schema and database connection, verifies Supabase tokens, and serves liveness plus read-only database readiness checks

## Build & Deploy

- `npm run build` generates Prisma Client and builds both workspaces.
- Schema changes are applied to Supabase with `npm run db:deploy` (Prisma reads `SUPABASE_DATABASE_URL` when `DATABASE_URL` is unset).
- The web app needs `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `API_BASE_URL` (an origin; the client appends `/api`). The API needs the same Supabase URL/anon key for token verification plus `DATABASE_URL` or `SUPABASE_DATABASE_URL`.
- Deploy the NestJS API separately and point `API_BASE_URL` at it. Browser calls use the Next `/backend` rewrite, so no public CORS configuration is required.
- Keep `LOCAL_AUTH_BOOTSTRAP` unset (or `0`) in production; the local `auth.users` stub exists only for Docker Postgres. No Supabase service role key is used by the API.