# 0001. Add Google sign in through Supabase

**Date**: 2026-12-20
**Status**: In Progress
**Rationale**: [rationale.md](./rationale.md)

## Summary

You can add Google sign in to both existing account pages without changing how the API authenticates users. Supabase will manage the Google identity and session, while the app keeps its existing user identifiers and data access rules.

## Requirements

**User stories**:

* As a returning user, I want to sign in with Google so that I can reach my account without entering a password.
* As a new user, I want to create an account with Google so that I can start using the app.

**Acceptance criteria**:

* **AC-1**: The login and signup pages show a Continue with Google action above the existing email and password form, separated by an Or divider. The existing email and password actions remain available.
* **AC-2**: Selecting Google starts Supabase Auth with the Google provider and only the identity permissions needed to sign in. A valid callback establishes the normal Supabase session, and the existing API continues to accept its access token.
* **AC-3**: Supabase creates a user for a new Google identity and links a Google identity to an existing account only when the email is verified and matches. Existing product data continues to use the same Supabase user ID.
* **AC-4**: After a successful callback, the app returns the user to the protected local path they originally requested. A missing or invalid destination falls back to the home page. External destinations and destinations starting with `//` are rejected.
* **AC-5**: Cancellation, provider errors, and invalid or expired callback data return the user to the login or signup page that started the flow. The page shows a safe error message and keeps email and password sign in available.
* **AC-6**: When `LOCAL_AUTH_BOOTSTRAP=1`, the callback bootstraps the authenticated user through the existing guarded API route. If bootstrap fails, the session remains active and a clear retry page can retry the operation. Production behavior remains unchanged when the setting is unset.
* **AC-7**: The Google provider and OAuth redirects are configured in Supabase and Google. The allowed app callback origins are local development and the production app only. No Google API access is requested.

## Decision

**Chosen option**: Option 1, add Google through the existing Supabase Auth.

Use the existing Supabase browser client to start OAuth (sign in through an identity provider) and a Next.js route to exchange the callback code. Keep the NestJS API as the owner of product data and continue verifying Supabase tokens.

## Feature design

**Data model sketch**:

| Entity | Key and relationship |
|---|---|
| Supabase user | Existing `auth.users.id` remains the user key used by product data |
| Google identity | Supabase managed `auth.identities` record belongs to a Supabase user. One user may have multiple identities |
| Product data | Existing user references remain unchanged |

No application fields, tables, or migrations are added.

**State transitions**:

| Current state | Event | Next state |
|---|---|---|
| Ready | User selects Google | Redirecting to Google |
| Redirecting to Google | Valid callback code | Session established |
| Redirecting to Google | Cancel, provider error, or invalid callback | Login or signup with a safe error |
| Session established | Local bootstrap succeeds or is disabled | Requested local destination |
| Session established | Local bootstrap fails while enabled | Retryable local bootstrap page |
| Retryable local bootstrap page | Retry succeeds | Requested local destination |

**API surface**:

| Surface | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| Google sign in action on login and signup | Browser call to Supabase Auth | Provider `google`, callback URL, optional validated local destination | Redirect to Google or a safe error | No app session required | Supabase initiation error |
| `/auth/callback` | `GET` | OAuth `code` and state cookies, optional local destination, provider error | Establishes Supabase cookies and redirects to destination or originating auth page | OAuth callback, validated by Supabase PKCE (a code check that binds the callback to the sign in request) | Missing or invalid code, state mismatch, provider cancellation, session exchange error |
| `/auth/local-bootstrap` | `GET` | Optional validated local destination | Retry page with a retry action | Existing Supabase session | Missing session, bootstrap retry failure |
| `/api/auth/local-bootstrap` | `POST`, existing NestJS route | No body. Supabase access token in the bearer header (an API credential sent with the request) | Existing guarded bootstrap response | Required Supabase bearer token. Writes only when `LOCAL_AUTH_BOOTSTRAP=1` | Existing unauthorized or service errors |

No Google specific NestJS endpoint is added. Login and signup email routes remain unchanged.

**Value sourcing**:

| Action | Value produced or displayed | Source |
|---|---|---|
| Start Google sign in | Provider and requested identity permissions | This decision: Google provider, identity only |
| Start Google sign in | Callback URL | Current web app origin and the fixed `/auth/callback` route |
| Start Google sign in | Requested return destination | Local path and query preserved by the proxy when it redirects a protected request to login. Use the home page when no destination exists |
| Complete callback | Supabase user ID and session | Supabase Auth code exchange |
| Complete callback | Final destination | Validated local destination from the callback. Use the home page if absent or invalid |
| Handle callback failure | Login or signup page to return to | A validated `from` value set to `login` or `signup` when sign in starts |
| Handle callback failure | User facing error | A safe local message selected from a known error category. Do not display raw provider descriptions |
| Retry local bootstrap | Authenticated user and retry result | Current Supabase session and the existing guarded API response |

**Key invariants**:

* Supabase remains the only identity and session provider.
* Only a same, verified email may be linked to an existing account through Supabase identity linking.
* The callback accepts only validated local paths. Reject absolute and protocol relative URLs.
* Google credentials stay in Supabase Auth provider configuration. Do not expose a Google client secret in web code or public environment variables.
* The API receives the existing Supabase access token, never a Google access token.
* Product queries continue to use the authenticated user ID. No authorization rule changes.
* Local bootstrap remains gated by `LOCAL_AUTH_BOOTSTRAP=1` and uses the existing idempotent API operation (safe to repeat).
* OAuth failure messages do not reveal provider details or credentials.

**Security model**:

The login and signup pages are public. Supabase validates the OAuth callback and creates the session. Protected app pages and the NestJS API continue to require the existing Supabase session or bearer token. The API continues to scope every data query to the authenticated user ID. Request only the Google identity permissions needed for sign in, and do not request Calendar, Drive, or other Google service access.

**Configuration required**:

* Google OAuth client ID and secret: configure in Supabase Auth provider settings. Keep the secret out of the web application.
* Google authorized redirect URI: use the provider callback URL shown by the Supabase project settings.
* Supabase redirect allowlist (approved destinations): include the local callback at `http://localhost:3000/auth/callback` and the production callback at `https://daystackup.vercel.app/auth/callback`. Do not add preview deployment URLs in this release.
* Application environment variables: no new variables. Preserve `LOCAL_AUTH_BOOTSTRAP` as a local only setting.

**Critical test scenarios**:

* Happy path: a new Google user signs in from either page, receives a Supabase session, and reaches the requested local path. Verifies **AC-1**, **AC-2**, **AC-4**.
* Existing account: a Google identity with a matching verified email links to the existing Supabase user ID. An unverified or different email does not silently link. Verifies **AC-3**.
* Safe redirects: a local destination is preserved, while an external destination and a protocol relative destination fall back to home. Verifies **AC-4**.
* OAuth failure: cancellation, invalid code, or state mismatch returns to the originating login or signup page with a safe error and leaves email and password sign in available. Verifies **AC-5**.
* Local bootstrap: success continues to the destination. Failure keeps the Supabase session and shows a retry action. Retry success continues to the destination. With bootstrap disabled, no write is attempted. Verifies **AC-6**.
* Authorization: Google sign in results in a normal Supabase token accepted by the existing API, and data remains scoped to that user. Verifies **AC-2**, **AC-3**.
* Configuration: the configured callback origins are local development and production only, and the request asks for no Google service permissions. Verifies **AC-7**.

## Build plan

The project has no recorded build approach, so this plan uses a Tracer Bullet. The first implementation slice should prove the full path from the existing button surface through Supabase and back to the current session and API model. The next slice should complete failure handling and local recovery.

1. Configure the Google provider in Supabase and Google, register the local and production callback URLs, and keep the Google secret in Supabase rather than application settings. Satisfies **AC-7**.
2. Add the Google action to both auth pages and the callback route. Preserve the requested path in the proxy, validate it at callback time, exchange the code for the Supabase session, and verify that the existing API accepts that session. Satisfies **AC-1**, **AC-2**, **AC-4**.
3. Verify matching verified email identity linking and ensure the new flow keeps existing Supabase user IDs and requests identity permissions only. Satisfies **AC-3**, **AC-7**.
4. Handle cancellation and callback errors with safe messages. Add the retryable local bootstrap page and use the existing guarded endpoint without changing API authorization. Satisfies **AC-5**, **AC-6**.
5. Add focused tests for destination validation, callback success and failure, identity linking expectations, local bootstrap retry, and unchanged email sign in. Update the README and feature overview with Google provider setup. Satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-5**, **AC-6**, **AC-7**.

## Consequences

**Positive**:

* Google sign in uses the current session and user isolation model.
* Email and password sign in remains available as a fallback.
* No application data migration or new authentication dependency is needed.

**Negative / tradeoffs**:

* Google and Supabase dashboard configuration is required before the flow can work.
* Redirect allowlists need attention when local or production origins change.
* A dedicated retry page is needed for the local bootstrap failure case.

**Neutral**:

* The NestJS API authentication guard and product data model do not change.
* Supabase remains responsible for provider identity metadata and account linking.

## Follow-up

* [ ] Confirm Google OAuth credentials and the Supabase project are available before implementation.
