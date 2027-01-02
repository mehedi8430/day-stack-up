# Verify: Pomodoro completion notifications · spec 0003 · updated 2027-01-02

_Steps derived from spec 0003 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [ ] Start a 25 minute Pomodoro focus phase and complete it. Confirm one desktop notification appears with the title "Pomodoro complete", the 25 minute duration, and the task title. Confirm one soft chime plays. → AC-1, AC-2, AC-9
- [ ] Trigger heartbeat and Pomodoro updates repeatedly for the same completed count. Confirm no second notification or chime appears. → AC-9
- [ ] Disable desktop notifications while keeping completion sound enabled, then complete a focus phase. Confirm no desktop notification appears and one chime plays. → AC-2, AC-3
- [ ] Enable desktop notifications and disable completion sound, then complete another focus phase. Confirm one desktop notification appears and no chime plays. Reload and confirm both preferences persist. → AC-2, AC-3, AC-4
- [ ] Dismiss the first use dialog with Not now. Reload the app and confirm the dialog does not appear again. Confirm the app notification preference is disabled. → AC-5, AC-6
- [ ] Open Settings and confirm the permission status guidance is accurate. Use Enable notifications from Settings or the first use dialog and confirm browser permission and the app notification preference update correctly. → AC-3, AC-5, AC-6
- [ ] In Settings, send a Test alert with desktop notifications allowed and enabled. Confirm one desktop notification appears and the chime follows the completion sound preference. → AC-7
- [ ] In Settings, send a Test alert with notifications disabled or browser permission not granted. Confirm no desktop notification is attempted and the chime follows the completion sound preference. → AC-7, AC-8
- [ ] Open Settings in a browser without Notification API support. Confirm unsupported browser guidance appears and no permission prompt or desktop notification is attempted. → AC-8
- [ ] Grant notification permission, then revoke it in browser site settings. Reload and open Settings. Confirm blocked permission guidance appears and no desktop notification is attempted. → AC-8

## Commands

- [ ] `npm run lint` → lint completes without errors. → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9
- [ ] `npm run test` → repository tests pass, including `apps/web/scripts/pomodoro-notifications.test.mjs`. → AC-9
- [ ] `npm run build` → both workspaces build. → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9
- [ ] Check API routes, schema, and migrations. Confirm no notification endpoint, database table, or migration was added. → AC-10

## Acceptance criteria coverage

- AC-1 covered by the notification title, duration, and task title check.
- AC-2 covered by the chime and independent preference checks.
- AC-3 covered by the notification preference and browser permission checks.
- AC-4 covered by the preference persistence check.
- AC-5 covered by the first use dialog visibility and reload check.
- AC-6 covered by the Enable and Not now actions.
- AC-7 covered by the Settings status and Test alert checks.
- AC-8 covered by the denied, unsupported, and revoked permission checks.
- AC-9 covered by the happy path and repeated update checks.
- AC-10 covered by the API, schema, and migration check.
