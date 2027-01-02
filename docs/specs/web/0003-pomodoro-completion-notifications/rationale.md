# Rationale: 0003 Pomodoro completion notifications

## Context

The focus timer already runs in the browser and saves the server owned Pomodoro state. A running timer returns phase transitions through heartbeat and Pomodoro mutations, but it did not previously tell you outside the browser tab that a focus phase ended.

The implementation needs to work without changing the API or database. The browser is responsible for permission, preferences, desktop delivery, and sound. The existing API remains responsible for Pomodoro deadlines and session state.

## Options considered

### Option 1: Browser Notifications API plus Web Audio

Use the browser notification system for desktop delivery and Web Audio for a soft completion chime.

**Pros**:
- Uses no server infrastructure or external notification provider.
- Works while the browser tab is open and the app is running in the background.
- Keeps notification and sound behavior independent.

**Cons**:
- Requires browser permission.
- Does not deliver across devices.
- Browser policies can suppress notifications or audio.

### Option 2: Server push notifications

Add push subscriptions and server delivery infrastructure.

**Pros**:
- Can continue after the browser tab closes.
- Supports cross device delivery.

**Cons**:
- Requires a service worker, push provider setup, subscriptions, and server storage.
- Adds unnecessary infrastructure for a local focused work alert.

### Option 3: Sound or in-app feedback only

Play a sound or show a Sonner toast without a browser notification.

**Pros**:
- Requires no browser permission.
- Is simpler to implement.

**Cons**:
- Does not alert you reliably outside the app.
- Defeats the main deep work use case.

## Rationale

The browser APIs provide enough capability for the stated use case. Server push is not needed because the app only needs to deliver an alert while the browser is open, and the existing global focus timer keeps the client state synchronized.

Web Audio is used for an independent soft chime, with no bundled audio asset required. Browser local storage is used because these preferences belong to this browser and do not need user data or API state.

The implementation accepts that the browser must remain open, cross device delivery is not supported, and browser or operating system policies may suppress sound or notification display.
