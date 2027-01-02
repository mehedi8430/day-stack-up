# 0003. Add Pomodoro completion notifications

**Date**: 2027-01-02
**Status**: In Progress
**Rationale**: [rationale.md](./rationale.md)

## Summary

DayStackUp alerts you when a Pomodoro focus phase completes. It can show a browser desktop notification and play a soft chime while you work in another app.

The implementation keeps browser notification permission separate from app preferences. A one time in app dialog asks for permission, Settings provides notification and sound controls, and the focus store prevents duplicate completion delivery.

## Requirements

**User stories**:
- As a signed in user, I want a desktop alert when my Pomodoro focus phase ends so I can leave another app and return at the right time.
- As a user, I want to control desktop alerts and the completion chime separately.
- As a user, I want permission requested clearly once, not automatically before I agree.
- As a user, I want repeated heartbeats or overlapping mutations to deliver only one alert per completed focus phase.

**Acceptance criteria**:
- **AC-1**: A Pomodoro focus completion produces a desktop notification with "Pomodoro complete" and the focus duration plus task title.
- **AC-2**: A Pomodoro focus completion plays a short two tone chime only when the app sound preference is enabled.
- **AC-3**: Desktop notifications require both the app notification preference and browser permission granted.
- **AC-4**: Notification and sound preferences persist in browser local storage and default to enabled.
- **AC-5**: Signed-in users see the first use permission dialog once only when browser permission is default and the prompt has not been seen.
- **AC-6**: The dialog supports Enable and Not now actions. Not now disables app notifications and marks the prompt seen.
- **AC-7**: Settings shows notification support and browser permission status and allows testing the alert.
- **AC-8**: Denied, unsupported, or revoked browser permission produces clear Settings guidance and never attempts to show a desktop alert.
- **AC-9**: One completed session and completed count produce at most one notification and at most one chime.
- **AC-10**: The implementation requires no API endpoint or database migration.

## Decision

**Chosen option**: Browser Notifications API plus Web Audio.

This is the smallest implementation that solves the deep work alert problem with the existing Next.js client and Zustand state. The app preference and browser permission remain separate so users can disable an alert even if the browser allows it, or block it cleanly when browser permission was denied.

## Feature design

**Data model sketch**:

There is no server data model change.

Browser local storage contains:

- `daystackup-pomodoro-notification-preferences`: notification enabled and sound enabled, both booleans.
- `daystackup-pomodoro-notification-prompt-seen`: prompt seen, boolean string.

**State transitions**:

The notification utility treats browser permission as `unsupported`, `default`, `granted`, or `denied`.

- `default` plus prompt not seen: show the first use dialog.
- `default` plus prompt seen: do not show the dialog.
- `granted`: allow app notifications if the app preference is enabled.
- `denied`: block desktop delivery, show browser settings guidance, and set the app notification preference to disabled when a permission request is denied.
- `unsupported`: show unsupported browser guidance and skip desktop permission and delivery actions.

**API and interface surface**:

There is no API surface. The web utility exposes functions for preference storage, permission, completion detection, notification delivery, and sound playback.

| Action | Key inputs | Key output | Error behavior |
|---|---|---|---|
| Request permission | User button action | Browser permission or unsupported | Denied response disables the app notification preference |
| Read preferences | Browser local storage | Notification and sound booleans | Invalid or missing data falls back to defaults |
| Detect completion | Previous and next FocusSession | Boolean completion transition | No result for unchanged phases or counts |
| Show completion | FocusSession | Desktop notification and optional chime | Silently respects disabled preferences and unsupported states |

**Value sourcing**:

| Action | Value produced or displayed | Source |
|---|---|---|
| Notification body | Focus duration | `session.pomodoroFocusMinutes` |
| Notification body | Task name | `session.taskTitle` |
| Completion key | Session and completion identity | `session.id` plus `session.pomodoroCompletedCount` |
| Desktop delivery | Allowed or blocked | App preference from local storage plus `Notification.permission` |
| Chime delivery | Allowed or blocked | App sound preference from local storage |
| Prompt visibility | Visible or hidden | Browser support, permission, and prompt seen state |

**Key invariants**:

- Completion delivery requires previous phase `focus`, next phase `short_break` or `long_break`, and an increased completed count.
- One session and completed count is delivered once per client page lifetime.
- Browser notification permission is never requested outside a user button action.
- The app preference and browser permission are independent.
- Unsupported or denied browser notification states never throw an application error.
- The API and database have no notification ownership or notification history.

**Security model**:

Notification text contains only the task title and Pomodoro duration already available in the authenticated focus session state. It stores no credentials or server data in local storage.

**Configuration required**:

No environment variables or server configuration are required.

**Implementation process**:

1. Add a notification utility in `apps/web/src/lib/notifications.ts`.
2. Detect the previous and next Pomodoro phase transition in the focus store.
3. Deliver the desktop notification and optional chime through one completion function.
4. Mount a first use permission dialog for authenticated users.
5. Add Notifications to Settings with separate preference switches and permission controls.
6. Add focused tests for short break and long break completion transitions.

**Critical test scenarios**:

- Happy path: a 25 minute focus phase changes to a break, verifies **AC-1**, **AC-2**, and **AC-9**.
- Repeated state update: heartbeat and break advance both return the same completed count, verifies **AC-9**.
- Independent preferences: notification off plus sound on plays only the chime, verifies **AC-2** and **AC-3**.
- Denied permission: Settings shows blocked guidance and no notification is created, verifies **AC-8**.
- Unsupported browser: Settings shows unsupported guidance and no permission action runs, verifies **AC-8**.
- First use: enable or dismiss marks the prompt seen and reload does not show it again, verifies **AC-5** and **AC-6**.

## Build plan

1. Create browser notification preference, permission, dedupe, notification, and sound helpers, satisfies **AC-3**, **AC-4**, **AC-8**, and **AC-9**.
2. Add completion transition detection and wire it to focus heartbeat and Pomodoro mutations, satisfies **AC-1**, **AC-2**, and **AC-9**.
3. Add the first use permission dialog and mount it with the authenticated global timer, satisfies **AC-5**, **AC-6**, and **AC-8**.
4. Add Notifications to Settings with separate switches, status, test alert, and permission action, satisfies **AC-3**, **AC-4**, and **AC-7**.
5. Add focused notification transition tests and run lint, test, and build validation, satisfies **AC-9** and the implementation verification.

## Consequences

**Positive**:
- Users get a clear alert outside the active browser tab.
- Notification and sound behavior can be controlled separately.
- The implementation stays in the web workspace and needs no API or database work.

**Negative and tradeoffs**:
- Completion delivery depends on the browser remaining open.
- Notification and chime behavior varies across browser and operating system policies.
- Preferences are local to the browser rather than synchronized across devices.

**Neutral**:
- The existing Pomodoro server state remains the source of truth.
- Desktop notification permission and app preferences remain separate concepts.
- Dedupe state lasts for the client page lifetime and is reset on reload.

## Follow-up

- Exercise the browser permission and notification behavior manually in supported browsers.
- Consider Service Worker push delivery only if cross tab and cross device notification delivery becomes a requirement.

## Migration plan

**Strategy**: no migration needed.

**Phases**:
1. The browser only implementation shipped alongside the existing focus timer.
2. No database, API, or server migration is required.

**Rollback**: Remove the notification utility imports and prompt settings UI, or disable app preferences. Existing Pomodoro behavior remains unchanged.

**Risks**:
- Browser permissions can be revoked after the app preference is enabled.
- Audio may be suppressed by browser autoplay or system mute policy.
- Heartbeats add at most a 60 second delivery delay.
