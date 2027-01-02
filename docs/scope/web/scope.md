# Scope: DayStackUp web

The web app helps people track habits, plan daily tasks, focus, and understand their progress.

**Build approach:** Tracer Bullet (prove a complete working path through the app and its existing services before expanding it).
**Workflow:** Alpha (run verification after building). This is the default for web features.

## At a glance

| # | Feature | Phase | Status |
|---|---|---|---|
| 1 | Google authentication | Authentication | done |
| 2 | Generic content tracker | Content | in-progress |
| 3 | Pomodoro completion notifications | Focus | in-progress |

## Authentication

### 1. Google authentication · done · Beta

Let new and returning users sign in with Google from the login and signup pages, while keeping email and password sign in available.
**Done when:** users can sign in or create an account with Google, return safely to the page they requested, and recover from provider or local setup errors.
- [x] Design it (spec): `/architect Google authentication`
- [x] Build it: `/develop Google authentication`
  - [x] Configure the provider and complete the sign in callback with the existing session and safe return path (AC-1, AC-2, AC-4, AC-7)
  - [x] Preserve verified account linking and request identity permissions only (AC-3, AC-7)
  - [x] Handle provider errors and local bootstrap retry (AC-5, AC-6)
  - [x] Add focused tests and setup documentation (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7)
- [x] Verify it: `/check verify Google authentication`
- [x] Test it: `/test Google authentication`
Spec [0001](../../specs/web/0001-google-authentication/index.md) · code in `apps/web/src/`

## Content

### 2. Generic content tracker · in-progress · Alpha

Let a signed in user capture ideas, create channel specific drafts, plan and record publication, and review results without tying the workflow to LinkedIn.
**Done when:** users can capture ideas without a channel, manage channels and content pillars, track separate channel versions through the workflow, use the board and calendar, review results, and see weekly publication progress.
- [x] Design it (spec): `/architect generic content tracker`
- [x] Build it: `/develop generic content tracker`
  - [x] Create the schema, migration, authenticated API, and idea capture inbox (AC-1, AC-2, AC-8, AC-12, AC-13, AC-14)
  - [x] Add reusable strategy settings, channel versions, archive and restore, and safe draft editing (AC-3, AC-4, AC-11, AC-12, AC-13)
  - [x] Add workflow stages, scheduling, review dates, board, and calendar (AC-5, AC-6, AC-7, AC-8)
  - [x] Add weekly goals, overview, and results tracking (AC-7, AC-9, AC-10)
  - [x] Finish Content navigation and cross view interactions. Add idea priority sorting with matching cursors, lifecycle based version date filters, complete month calendar results, and focused API and web tests (AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-13, AC-14)
- [ ] Verify it: `/check verify generic content tracker`
Spec [0002](../../specs/web/0002-content-tracker/index.md) · code in `apps/web/src/` and `apps/api/src/features/`

## Focus

### 3. Pomodoro completion notifications · in-progress

Alert users outside the app when a Pomodoro focus phase completes, with a desktop notification and an optional chime, while keeping browser permission separate from app preferences.
**Done when:** signed in users can enable or disable desktop notifications and completion sound separately, grant or dismiss browser permission once, test the alert, and receive at most one notification and chime for each completed focus phase without API or database state.
- [x] Design it (spec): `/architect Pomodoro completion notifications`
- [x] Build it: `/develop Pomodoro completion notifications`
  - [x] Add preference, permission, dedupe, notification, and chime helpers (AC-3, AC-4, AC-8, AC-9)
  - [x] Detect focus completion and trigger alerts from focus session updates (AC-1, AC-2, AC-9)
  - [x] Add the first use permission dialog and Settings notification controls with test alert (AC-5, AC-6, AC-7)
  - [x] Add focused notification tests and run validation (AC-9)
- [ ] Verify it: `/check verify Pomodoro completion notifications`
Spec [0003](../../specs/web/0003-pomodoro-completion-notifications/index.md) · code in `apps/web/src/lib/notifications.ts`, `apps/web/src/components/notification-permission-prompt.tsx`, `apps/web/src/components/global-focus-timer.tsx`, `apps/web/src/stores/focus.store.ts`, and `apps/web/src/app/settings/_components/notification-settings.tsx`
