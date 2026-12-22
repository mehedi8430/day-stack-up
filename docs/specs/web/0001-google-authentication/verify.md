# Verify: Google authentication · spec 0001 · updated 2026-12-20

_Steps derived from spec 0001 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [x] Open `/login` and `/signup`. Confirm Google sign in appears above each email form with an Or divider, and email sign in remains available. → AC-1
- [x] Start sign in from each page. Confirm the OAuth request uses Google and requests only `openid email profile`. → AC-2, AC-7
- [x] Start sign in on local and production app origins. Confirm each callback URL uses that origin and the fixed `/auth/callback` path. → AC-7
- [x] Open `/calendar?view=week` while signed out. Confirm the proxy carries the path and query through sign in. With no destination, confirm the home page is used. → AC-4
- [x] Complete a new user sign in and a sign in for an existing account with the same verified email. Confirm the API accepts the Supabase session and the existing user ID is kept. Try an unverified or different email and confirm it is not silently linked. → AC-2, AC-3
- [x] Complete a callback with a valid local destination. Confirm the user reaches it. Try external, protocol relative, and malformed destinations and confirm they fall back to `/`. → AC-4
- [x] Start from login and signup separately, then cancel or submit invalid callback data. Confirm each failure returns to its starting page. Confirm an invalid `from` value defaults to login, the message is safe, and the email form remains available. → AC-5
- [x] Trigger a provider failure. Confirm only the mapped safe message appears, not raw provider text. → AC-5
- [x] With `LOCAL_AUTH_BOOTSTRAP=1`, confirm bootstrap success returns to the requested page. Force a failure, confirm the session stays active, then retry. With the setting unset, confirm no bootstrap write occurs. → AC-6
- [x] In Google and Supabase settings, allow only the local and production callbacks. Confirm no Google service API access is requested. → AC-7

## Commands

- [x] `npm run test` → existing tests pass. → AC-4, AC-5

## Acceptance-criteria coverage

- AC-1 covered by the login and signup UI check.
- AC-2 covered by the OAuth request, session exchange, and API acceptance checks.
- AC-3 covered by the verified email linking and user ID check.
- AC-4 covered by the protected path, query, and safe destination checks.
- AC-5 covered by the cancellation, invalid callback, and safe message checks.
- AC-6 covered by the enabled and disabled local bootstrap checks.
- AC-7 covered by the callback configuration and identity permission checks.
