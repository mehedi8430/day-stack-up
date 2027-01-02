# Focus Timer — Behavior and API

The focus timer is a task-linked work timer used by the Daily Planner. It supports a plain count-up mode and a Pomodoro mode. Both modes share the same `focus_sessions` row; Pomodoro changes the mode of an existing session rather than creating a separate timer.

This document covers how time is counted, how sessions move between states, what happens when the client stops unexpectedly, and which API call drives each action.

## Key concepts

- **One session per task at a time.** A task can have at most one unfinished focus session. Starting the same task again reuses that session.
- **One running session per user.** Starting or resuming a session pauses other running sessions for that user.
- **Timer state is separate from task status.** Finishing a timer does not automatically complete the task. The finish dialog offers an optional **Mark this task as done** checkbox.
- **Display time and saved time are different.** The UI recalculates elapsed time from saved timestamps once per second. The server independently calculates elapsed time whenever a mutation or heartbeat arrives.
- **Only whole unreported minutes are written to the task.** Sub-minute remainders stay in the session and carry forward.

## Time accounting

### What the UI shows

For a running count-up session, the client computes:

```text
elapsedSeconds = accumulatedSeconds + floor((now - segmentStartedAt) / 1000)
```

For a paused session, it shows `accumulatedSeconds`. The ticking clock is a shared one-second React store; it is a display mechanism, not the source of truth.

Pomodoro displays a countdown instead:

```text
remainingSeconds = max(0, ceil((pomodoroPhaseEndsAt - now) / 1000))
```

If the phase is paused, the stored `pomodoroRemainingSeconds` is used.

### What the server saves

The API uses the same timestamp-based elapsed calculation. It never relies on client tick counts.

```text
elapsedSeconds = accumulatedSeconds + floor((now - segmentStartedAt) / 1000)
```

When a Pomodoro focus phase has a deadline, the current segment is capped at `pomodoroPhaseEndsAt`. A late heartbeat therefore cannot credit work beyond the scheduled end of that focus interval.

Whenever a sync happens, the server calculates:

```text
newWholeMinutes = floor(max(0, elapsedSeconds - reportedSeconds) / 60)
```

If `newWholeMinutes > 0`:

- `daily_planner_tasks.duration_minutes` is incremented by that amount (including any manually entered minutes).
- The session's `reportedSeconds` is advanced by `newWholeMinutes * 60`.
- `accumulatedSeconds` is checkpointed and, for a heartbeat, a new segment starts at the current time.

Example: 90 seconds of elapsed time credits 1 minute; 60 seconds are marked reported and 30 seconds remain pending. At 130 elapsed seconds, another full minute is credited because the difference from the reported watermark is 70 seconds.

The `reportedSeconds` watermark is updated with a compare-and-swap, and the session row is locked for the transaction. Concurrent requests or a second tab therefore cannot credit the same minute twice.

### Heartbeat

While the active session status is `running`, the global timer sends a heartbeat every 60 seconds. The heartbeat:

1. Computes elapsed time from timestamps.
2. Credits any newly completed whole minutes to the task.
3. Checkpoints `accumulatedSeconds` and moves `segmentStartedAt` to now.
4. Completes an expired Pomodoro focus phase if one is due.

A failed heartbeat is intentionally ignored by the client. The next successful heartbeat, pause, finish, or switch recalculates from the saved timestamps and catches up.

## Session statuses

| Status | Meaning |
| --- | --- |
| `running` | A count-up segment or a Pomodoro focus segment is actively accruing work time. |
| `paused` | Work time is not accruing. The session may have a paused focus interval, a live Pomodoro break countdown (`pomodoroPhaseEndsAt` set), a paused break, or an expired break waiting for the next focus. |
| `completed` | The session is finished and has an `endedAt` timestamp. It no longer appears as the active session. |

A live Pomodoro break is represented by `status = paused` plus a `pomodoroPhaseEndsAt` deadline. Break time is displayed but is never added to task work time.

## Count-up lifecycle

### Start

`POST /api/focus/sessions` with `{ "taskId": "..." }`.

- The API verifies that the task exists and belongs to the authenticated user.
- If the task already has an unfinished session, it is reused instead of duplicated.
  - A running session is returned as-is.
  - A paused session is restarted with a new segment.
- If there is no unfinished session, a new row is created with `status = running`, `accumulatedSeconds = 0`, and `startedAt` / `segmentStartedAt` set to now.
- Any other running session for the user is paused at the same moment, and its newly completed minutes are synced.
- The UI asks for confirmation before switching away from a different running task. The server enforces the pause-and-switch behavior.

### Starting from a planner task

The task-row **Focus** button calls `requestStart(task.id, { openPomodoro: task.isDeepWork })`.

- **Normal tasks** start or resume the session in count-up mode.
- **Deep Work tasks** start or resume the session and then open the Pomodoro preset dialog. Opening the dialog does not enable Pomodoro: the session remains a running count-up timer until the user chooses **Classic** or **Long focus** and presses **Start Pomodoro**. Closing the dialog without starting leaves the session running in count-up mode.
- If another task is currently running, the switch confirmation appears before any start occurs. Confirming switches focus, pauses the previous session, and still opens the Pomodoro preset dialog for the Deep Work task; cancelling leaves the current timer running and opens no dialog.
- If the start request fails, no Pomodoro dialog opens.

### Running

The timer bar and task-row controls show elapsed time from the saved session values. The UI does not write a row on every tick.

### Pause

`POST /api/focus/sessions/:id/pause`.

- Elapsed time is synced.
- The current segment is closed.
- `status` becomes `paused`.
- Accumulated time is preserved.

Pausing a Pomodoro break stores the break's remaining seconds and clears the break deadline, so the break can be resumed later.

### Resume

`POST /api/focus/sessions/:id/resume` with `{ "skipBreak": false }` by default.

For a normal count-up session:

- `status` becomes `running`.
- A new segment starts now.
- Previously accumulated time is preserved.
- Other running sessions are paused.

### Finish

`POST /api/focus/sessions/:id/finish` with `{ "markTaskDone": false }` by default.

- Work time up to now is synced.
- `status` becomes `completed` and `endedAt` is set.
- The active session is cleared from the client store.
- If `markTaskDone` is true, the planner task is also marked `done`. When that task is linked to a habit, the same transaction runs the linked-habit sync: the habit is completed for the task's date with `source = 'task'` unless a manual completion already exists. The returned `taskUpdates` includes the status change so the client mirrors the habit completion.
- Finishing is the only way to close a session completely. Pausing never ends it.

### Switching tasks

The client calls `POST /api/focus/sessions` for the new task after confirmation. The server pauses the previous running session, syncs its time, and starts or resumes the new task's session.

## Pomodoro lifecycle

Pomodoro is a mode on the current task-linked session. It does not create a second timer row and does not change `accumulatedSeconds` when it is enabled.

### Start Pomodoro

`POST /api/focus/sessions/:id/pomodoro/start` with:

```json
{
  "focusMinutes": 25,
  "shortBreakMinutes": 5,
  "longBreakMinutes": 15
}
```

Validation:

- `focusMinutes`: integer, 1–120
- `shortBreakMinutes`: integer, 1–30
- `longBreakMinutes`: integer, 1–60

The API sets:

- `pomodoroEnabled = true`
- `pomodoroPhase = focus`
- `pomodoroPhaseEndsAt = now + focusMinutes`
- The selected break durations
- `pomodoroCompletedCount = 0`

If Pomodoro is already enabled, the call is a no-op and returns the current session.

### Focus phase

- The UI shows the focus countdown and progress.
- A late heartbeat cannot credit work past the focus deadline.
- When the deadline passes, the client's mounted Pomodoro controller checks every 500 ms and calls `advance`. A heartbeat can also complete an expired focus phase.

### Focus complete

`POST /api/focus/sessions/:id/pomodoro/advance`.

When the focus interval has expired:

- Elapsed focus time is synced. The end time is the scheduled deadline, not the moment the API call arrives.
- `pomodoroCompletedCount` increases by one.
- The next phase is `long_break` every fourth completed focus interval; otherwise it is `short_break`.
- `status` becomes `paused`.
- `segmentStartedAt` is cleared.
- `pomodoroPhaseEndsAt` is set to the break's end.

`advance` is a no-op if the focus interval has not expired.

When the client receives the server transition from `focus` to `short_break` or `long_break` with a higher completed count, it emits at most one browser completion alert for that session and count. Delivery is deduplicated for the client page lifetime with a key built from the session ID and completed count.

The alert has two independent parts:

- A desktop notification through the browser Web Notifications API, titled "Pomodoro complete" with the focus duration and task title in the body.
- A two-tone chime generated by the Web Audio API.

Desktop notifications require both the app notification preference and browser permission `granted`; the chime requires only the sound preference. Preferences are stored in browser `localStorage` under `daystackup-pomodoro-notification-preferences` and default to notifications and sound enabled. Browser permission is separate and browser-owned. Unsupported, denied, or revoked permission skips desktop delivery without throwing an error or blocking the chime. There is no API endpoint or database state for notification preferences, permission, or history.

Signed-in users see the one-time in-app permission dialog when browser permission is `default` and the prompt has not been seen (`daystackup-pomodoro-notification-prompt-seen`). The prompt is mounted with the authenticated global focus timer and never requests permission automatically. **Enable notifications** asks the browser and marks the prompt seen; a denied response sets the app notification preference to disabled. **Not now** or dismissing the dialog marks the prompt seen and disables the app notification preference.

Settings > Notifications shows separate **Desktop notifications** and **Completion sound** switches, browser support and permission status, an **Enable notifications** action that is disabled when unsupported or already allowed, and a **Test alert** action. The status reads `Not requested yet`, `Allowed in browser settings`, `Blocked. Allow notifications in browser site settings.`, or `Not supported by this browser`. A denied or unsupported state shows guidance and skips desktop notifications. **Test alert** follows the same preference and permission checks as a real completion.

### Breaks

During a break:

- The countdown is driven by `pomodoroPhaseEndsAt`.
- Break time does not add to `duration_minutes`.
- Pause stores remaining seconds in `pomodoroRemainingSeconds` and clears the deadline.
- Resume restores the deadline from the stored remaining seconds.
- `Skip break` calls resume with `skipBreak = true` and immediately starts the next full focus phase.
- When the break reaches zero, the dialog shows **Start next focus**. Breaks do not automatically start the next focus interval.

### Take a break now

`POST /api/focus/sessions/:id/pomodoro/break`.

This ends the current focus interval early:

- It counts as a completed focus interval.
- Only the actual elapsed focus time is recorded, not the full preset duration.
- The normal break selection applies, including the long break after every fourth completion.
- The session moves to the break state.

### Switch to count-up

`POST /api/focus/sessions/:id/pomodoro/stop`.

This turns Pomodoro off without ending the session:

- `pomodoroEnabled` becomes false and the phase fields are cleared.
- If the session was running in focus, it continues running as a count-up timer.
- If it was paused in focus, it remains paused as a count-up timer.
- If it was in a break, it resumes as a running count-up timer from now.
- Accumulated time and the task relationship are preserved.

### Finish during Pomodoro

`POST /api/focus/sessions/:id/finish` ends the entire session, not just the current Pomodoro phase. If the focus deadline has already passed, that focus interval is completed first, then the session is closed. Any break time is excluded.

## Exception, offline, and crash behavior

There is currently **no automatic stop policy** for a running count-up session. There is no stale-session cleanup job, server-side watchdog, or `beforeunload` / `visibilitychange` handler.

| Situation | What happens |
| --- | --- |
| Tab closed, browser crash, or client exception | Heartbeats stop, but the session stays `running` with its last `segmentStartedAt`. On return, `GET /api/focus/active` restores it. The UI immediately shows the whole away period as elapsed. The next sync credits that gap in whole minutes. |
| User never returns | The session remains `running` indefinitely. It is only paused, finished, or replaced when the user acts, or paused when another session starts. |
| Network failure during heartbeat | The client ignores the error. Time is not lost; the next successful server call recalculates from timestamps. |
| Start or resume another task | The server pauses every other running session for that user and syncs its time up to the switch. |
| Pomodoro focus while the app is closed | The current focus segment is capped at `pomodoroPhaseEndsAt`. On return, the expired focus phase is advanced into a break; a day away cannot credit more than that focus interval. |
| Pomodoro break while the app is closed | The break deadline expires. The UI shows the break as complete and waits for **Start next focus**. The next focus does not start automatically. |
| User pauses or finishes after a long gap | The gap is included because elapsed time is derived from `segmentStartedAt`; this is existing behavior, not a recovery failure. |

The practical consequence: a count-up timer is reload-safe and crash-tolerant, but it can over-count idle or offline time if the user leaves it running. Pomodoro limits over-counting for the current focus segment by enforcing its deadline. Adding auto-pause, a stale-session cutoff, or a last-heartbeat grace period would be a product change, not a bug fix in the existing exception path.

## API reference

### Authentication and paths

All focus endpoints require a Supabase bearer token:

```http
Authorization: Bearer <supabase-access-token>
```

The canonical API paths start with `/api` because the NestJS app uses a global prefix. Browser code calls the same-origin proxy at `/backend/...`, which rewrites to the API origin plus `/api/...`. Server code calls the API origin directly. Swagger is available at `/api/docs` and the JSON document at `/api/docs-json`.

Every query is scoped by the authenticated `userId`; focus sessions and planner task updates must never cross users.

### Response shapes

All successful responses use the global envelope:

```json
{
  "success": true,
  "data": {}
}
```

The web API client unwraps the envelope before returning data to the store.

Most mutations return:

```ts
interface FocusMutationResult {
  session: FocusSession;
  taskUpdates: PlannerTaskPatch[];
}
```

`taskUpdates` contains any task fields changed by the operation, usually `durationMinutes` and optionally `status`. The focus store applies those patches immediately so the task row reflects new tracked time without a refetch.

`GET /api/focus/active` returns:

```ts
interface FocusActiveResult {
  session: FocusSession | null;
}
```

The active lookup prefers the most recently updated `running` session. If none exists, it returns the most recently updated `paused` session with no `endedAt`. Completed sessions are not returned.

Key `FocusSession` fields:

```ts
interface FocusSession {
  id: string;
  userId: string;
  taskId: string;
  taskTitle: string;
  taskDate: string;
  taskStatus: "planned" | "done" | "skipped";
  status: "running" | "paused" | "completed";
  startedAt: string;
  segmentStartedAt: string | null;
  endedAt: string | null;
  accumulatedSeconds: number;
  reportedSeconds: number;
  pomodoroEnabled: boolean;
  pomodoroPhase: "focus" | "short_break" | "long_break" | null;
  pomodoroPhaseEndsAt: string | null;
  pomodoroRemainingSeconds: number | null;
  pomodoroFocusMinutes: number;
  pomodoroShortBreakMinutes: number;
  pomodoroLongBreakMinutes: number;
  pomodoroCompletedCount: number;
  createdAt: string;
  updatedAt: string;
}
```

### Endpoints

| Purpose | Method and path | Client method | Request body |
| --- | --- | --- | --- |
| Restore the active timer | `GET /api/focus/active` | `browserApi.focus.getActive()` | None |
| Start a count-up session or resume the task's unfinished session | `POST /api/focus/sessions` | `browserApi.focus.startSession(taskId)` | `{ "taskId": "uuid" }` |
| Enable Pomodoro on the current session | `POST /api/focus/sessions/:id/pomodoro/start` | `browserApi.focus.startPomodoro(sessionId, settings)` | `{ "focusMinutes": 25, "shortBreakMinutes": 5, "longBreakMinutes": 15 }` |
| Complete an expired focus phase and start a break | `POST /api/focus/sessions/:id/pomodoro/advance` | `browserApi.focus.advancePomodoro(sessionId)` | None |
| End the focus phase early and start a break | `POST /api/focus/sessions/:id/pomodoro/break` | `browserApi.focus.takePomodoroBreak(sessionId)` | None |
| Turn off Pomodoro and continue as count-up | `POST /api/focus/sessions/:id/pomodoro/stop` | `browserApi.focus.stopPomodoro(sessionId)` | None |
| Pause a running session or a Pomodoro break | `POST /api/focus/sessions/:id/pause` | `browserApi.focus.pause(sessionId)` | None |
| Resume a paused session, focus phase, or break | `POST /api/focus/sessions/:id/resume` | `browserApi.focus.resume(sessionId, skipBreak)` | `{ "skipBreak": false }` |
| Finish and close the session | `POST /api/focus/sessions/:id/finish` | `browserApi.focus.finish(sessionId, markTaskDone)` | `{ "markTaskDone": false }` |
| Checkpoint time and sync whole minutes | `POST /api/focus/sessions/:id/heartbeat` | `browserApi.focus.heartbeat(sessionId)` | None |

### Endpoint behavior details

| Endpoint | Important behavior |
| --- | --- |
| `GET /active` | Returns a running session first, otherwise the latest paused session. Used on app layout mount to restore the floating timer after navigation or reload. |
| `POST /sessions` | Creates a session only when the task has no unfinished session. Pauses other running sessions and returns their task updates. |
| `POST /pomodoro/start` | No-op if Pomodoro is already enabled. Starts a fresh focus phase and resets the completed-cycle counter. |
| `POST /pomodoro/advance` | Only acts when the focus deadline has passed. Chooses a short break, or a long break after every fourth completion. |
| `POST /pomodoro/break` | "Take a break now." Counts the focus interval as complete and starts the appropriate break immediately. |
| `POST /pomodoro/stop` | "Switch to count-up." Does not end the session or reset tracked time. A break becomes a running count-up timer. |
| `POST /pause` | Syncs and checkpoints a running session. If an expired Pomodoro focus is found, it completes that focus into a break instead. Pausing a live break stores the remaining seconds. |
| `POST /resume` | Resumes a break when `skipBreak` is false and time remains; otherwise starts the next full focus. Resumes a paused focus with its remaining focus time. Resumes a count-up session with a new segment. |
| `POST /finish` | Syncs the final time, sets `completed` and `endedAt`, and optionally marks the task done. Calling finish again on a completed session only applies the optional task status change. |
| `POST /heartbeat` | Syncs elapsed time and advances the segment start. If an expired Pomodoro focus is found, converts it to a break instead of treating the gap as focus work. |

## Persistence and data model

Focus sessions are stored in `focus_sessions`:

- `startedAt`, `segmentStartedAt`, `endedAt` track the session timeline.
- `accumulatedSeconds` is the checkpointed work time.
- `reportedSeconds` is the watermark of time already added to the task.
- `status` is `running`, `paused`, or `completed`.
- Pomodoro fields store the mode, phase, deadline or paused remaining time, preset durations, and completed-cycle count.

The task's `duration_minutes` is the aggregate for tracked work. Focus time is added incrementally in whole minutes; manually entered time is preserved.

Database invariants:

- At most one `running` focus session per user.
- At most one unfinished (`endedAt IS NULL`) session per task.
- Focus seconds are non-negative.
- A completed session must have an `endedAt`.
- Every focus query is scoped by `userId`.

## Client integration

| Concern | Location |
| --- | --- |
| Global mount, active-session restore, 60-second heartbeat | `apps/web/src/components/global-focus-timer.tsx` |
| Session state and mutations | `apps/web/src/stores/focus.store.ts` |
| One-second display clock and elapsed calculation | `apps/web/src/app/planner/_components/use-focus-elapsed.ts` |
| Floating timer bar | `apps/web/src/app/planner/_components/planner-timer-bar.tsx` |
| Task-row Focus / pause / finish controls (Deep Work Focus opens Pomodoro setup) | `apps/web/src/app/planner/_components/task-focus-controls.tsx` |
| Switch and finish dialogs | `apps/web/src/app/planner/_components/focus-dialogs.tsx` |
| Pomodoro dialog and expired-focus auto-advance | `apps/web/src/app/planner/_components/focus-pomodoro-dialog.tsx` |
| First-use permission dialog | `apps/web/src/components/notification-permission-prompt.tsx` |
| Notification and sound preferences, permission, and completion delivery | `apps/web/src/lib/notifications.ts` |
| Notification settings UI | `apps/web/src/app/settings/_components/notification-settings.tsx` |
| Notification transition tests | `apps/web/scripts/pomodoro-notifications.test.mjs` |
| Linked-habit client sync when task updates arrive | `apps/web/src/lib/task-habit-sync.ts`, `apps/web/src/stores/planner.store.ts` |
| Client API methods | `apps/web/src/lib/api/modules/focus.ts` |
| Pure timer math | `apps/web/src/lib/focus-timer.ts` |

### API and server source

| Concern | Location |
| --- | --- |
| Controller and route definitions | `apps/api/src/features/focus/focus.controller.ts` |
| Session lifecycle and Pomodoro transitions | `apps/api/src/features/focus/focus.service.ts` |
| Locking, elapsed calculation, minute sync | `apps/api/src/features/focus/focus-accounting.ts` |
| Pomodoro math | `apps/api/src/features/focus/focus-timer.ts` |
| Request validation | `apps/api/src/features/focus/dto/` |
| Database schema | `prisma/schema.prisma` (`FocusSession`) |
| Existing schema migration | `prisma/migrations/20261113120000_add_focus_sessions/migration.sql` |
