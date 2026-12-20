# 0001 · Google authentication rationale

## Context

The web app currently creates email and password sessions through Supabase Auth. The login and signup pages call Next.js route handlers, and the Supabase session is stored in cookies. The NestJS API verifies Supabase access tokens and scopes product data to the authenticated user.

The current flow sends people who need to log in to the login page, but it does not retain the protected page they first requested. There is also no OAuth (sign in through an identity provider) callback route. The project already uses Supabase Auth and its browser and server clients, so the new sign in method needs to fit that session flow and preserve the existing email and password option.

## Options considered

### Option 1: Add Google through the existing Supabase Auth

Use the existing Supabase browser client to start Google sign in, then exchange the returned code in a Next.js callback route.

**Pros**:

* Reuses the existing identity, session cookies, API token verification, and user IDs.
* Needs no new package, application database field, or NestJS authentication endpoint.

**Cons**:

* Requires setup in both Google and Supabase dashboards.
* OAuth redirect URLs must be maintained for local development and production.

### Option 2: Add Google authentication to the NestJS API

Make the API own the Google redirect and callback, then adapt its result to the existing session model.

**Pros**:

* Keeps more of the sign in flow under server control.

**Cons**:

* Duplicates responsibilities that Supabase Auth already owns.
* Risks creating a second session or identity path that the API would need to maintain.

### Option 3: Add a separate authentication provider

Keep Supabase for current users and introduce another provider for Google sign in.

**Pros**:

* Could fit a future requirement for features that Supabase Auth cannot provide.

**Cons**:

* Adds a second user and session system without a current need.
* Would complicate token verification and account linking.

## Rationale

The current product already relies on Supabase for identity and sessions, and the API already verifies its access tokens. Reusing that path lets Google sign in create the same kind of application user without a second token format, a new database model, or a change to user scoped queries.

The callback must also preserve the requested page safely because the current proxy redirects to login without retaining that destination. A local only destination rule prevents an OAuth callback from becoming an external redirect. The extra dashboard setup is a small operational cost compared with running a second identity system.
