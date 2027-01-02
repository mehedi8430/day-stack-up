# Verify: 0003 Pomodoro completion notifications

## Happy path

- Start a 25 minute Pomodoro focus phase.
- Complete the focus phase and confirm one desktop notification appears.
- Confirm the notification title is "Pomodoro complete".
- Confirm the notification includes the 25 minute duration and task title.
- Confirm one soft chime plays.

Verifies **AC-1**, **AC-2**, and **AC-9**.

## Repeated updates

- Complete a focus phase.
- Trigger heartbeat and Pomodoro updates repeatedly for the same completed count.
- Confirm no second notification or chime appears.

Verifies **AC-9**.

## Independent preferences

- Disable desktop notifications while keeping completion sound enabled.
- Complete a focus phase.
- Confirm no desktop notification appears and one chime plays.

Then enable desktop notifications and disable completion sound.

- Complete another focus phase.
- Confirm one desktop notification appears and no chime plays.

Verifies **AC-2**, **AC-3**, and **AC-4**.

## Browser permission

- Dismiss the first use dialog with Not now.
- Reload the app.
- Confirm the dialog does not appear again.
- Open Settings and confirm blocked or default permission guidance is accurate.
- Enable notifications from Settings or the first use dialog.
- Confirm browser permission and app notification preference update correctly.

Verifies **AC-5**, **AC-6**, **AC-7**, and **AC-8**.

## Unsupported browser

- Open Settings in a browser without Notification API support.
- Confirm the app displays unsupported browser guidance.
- Confirm no permission prompt or desktop notification is attempted.

Verifies **AC-8**.

## Revoked permission

- Grant notification permission, then revoke it in browser site settings.
- Reload the app and open Settings.
- Confirm the app reports blocked permission and no desktop notification is attempted.

Verifies **AC-8**.

## Validation

- Run `npm run lint`.
- Run `npm run test`.
- Run `npm run build`.
