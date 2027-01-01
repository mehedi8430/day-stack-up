# Plan: Pomodoro Completion Notification for Deep Focus

## Context

The user wants to be reminded when a Pomodoro session (e.g., 25 minutes) completes while working outside the DayStackUp app — for example, in VS Code or another application. Currently, DayStackUp has a Pomodoro timer system but **no notification mechanism** when a session ends. The timer runs in the browser, and when the time is up, the session is completed server-side (via heartbeat), but the user gets no audible, visual, or system notification unless they happen to have the browser tab open and active.

## Problem

- Pomodoro sessions end server-side via `FocusService.heartbeat()` every 60 seconds
- No desktop notification, sound, or alert is triggered when a session completes
- User working in VS Code (or another app) won't know the 25-min session is done
- This breaks the deep-work flow: the purpose of timed sessions is defeated if the user doesn't know when time is up

## Solution: Browser Web Notifications API

The most direct approach is to use the **Web Notifications API** to show desktop notifications when a Pomodoro session completes. This works in modern browsers and requires only:

1. Request notification permission from the user (once)
2. Show a notification when the Pomodoro phase ends
3. Optionally play a sound

### Where to implement

**Web side** (`apps/web/src/`):
- `apps/web/src/lib/notifications.ts` — new utility for permission + showing notifications
- Modify `apps/web/src/stores/focus.store.ts` — trigger notification when session completes
- Modify `apps/web/src/app/planner/_components/global-focus-timer.tsx` — integrate notification trigger
- Modify `apps/web/src/app/layout.tsx` — request permission on app load

**API side** — No changes needed. The heartbeat already completes the session; we just need to notify the client.

### Flow

1. User opens DayStackUp app → permission prompt shows once
2. User allows notifications
3. User starts a 25-min Pomodoro session
4. When 25 minutes elapse, `heartbeat()` completes the Pomodoro phase
5. Client receives the update (via existing state management)
6. Notification is shown: "Pomodoro complete — 25 min focus session finished"
7. (Optional) Soft chime/sound plays in the browser

### Key files to create/modify

- **Create:** `apps/web/src/lib/notifications.ts` — permission request, show notification, play sound
- **Modify:** `apps/web/src/stores/focus.store.ts` — call notification on session state changes
- **Modify:** `apps/web/src/app/planner/_components/global-focus-timer.tsx` — integrate notification trigger in the timer bar/dialogs
- **Modify:** `apps/web/src/app/layout.tsx` — request permission on mount

### Alternative approaches considered

1. **Sound only** — Simpler but less accessible; user might have audio muted
2. **Email/push notification** — Requires server infrastructure; overkill for a local/web app
3. **Browser alarm API** — More complex; notifications API is sufficient
4. **Nothing** — User asked for a solution

### Verification

- `npm run lint` passes
- `npm run build` passes
- Manual test: start a 25-min Pomodoro, minimize browser/ switch to VS Code, wait for time to expire → desktop notification appears
- Permission prompt appears once on first app load; can be revoked in browser settings

### Non-goals (out of scope for this plan)

- Cross-device notifications (phone/desktop separate from browser)
- Persistent notification history or logging
- Custom notification sounds beyond the browser default
- Integration with external task managers or calendars