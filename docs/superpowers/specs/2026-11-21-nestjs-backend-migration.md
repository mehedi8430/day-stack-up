# NestJS Backend Migration Spec

> This spec captures Prompts 2–6 of the backend-separation work. It is the
> binding requirements document for the migration plans that follow.

## Goal

Move DayStackUp's backend behavior from Next.js server actions into the
existing NestJS API without changing user-facing functionality, authentication,
data ownership, or existing database data.

## Global constraints

- Never reset, recreate, or delete the database or its migrations.
- Do not run production migrations without explicit approval.
- Do not deploy or perform destructive production operations without explicit
  approval.
- Supabase Auth remains the only authentication provider. Existing users,
  accounts, and sessions must keep working.
- Every data query must be scoped to the authenticated `userId`. RLS remains
  defense-in-depth, not the runtime mechanism.
- Preserve existing tables, relationships, constraints, migration history, date
  handling, validation behavior, and user ownership rules.
- Preserve the existing Next.js UI, interactions, and features while replacing
  backend dependencies incrementally.
- Keep Zustand for client/UI state. Use TanStack Query for server state where
  appropriate.
- Do not remove Prisma or server-action dependencies until their replacements
  are working and tested.
- Follow the existing monorepo conventions: npm workspaces, ESM NestJS
  (`*.js` relative imports), Vitest, oxlint, Prettier.
- Read the relevant NestJS and Next.js documentation under `node_modules`
  before using APIs that may have changed.

## Prompt 2 — Integrate Prisma and PostgreSQL

- Reuse the existing Prisma 7 schema and migration history at the repo root.
- Connect the NestJS API to the existing PostgreSQL database.
- Configure Prisma 7 correctly, including the PostgreSQL adapter.
- Preserve all existing tables, relationships, data, and constraints.
- Test database connectivity with safe read-only queries.
- Do not run `prisma migrate dev`, `migrate reset`, or any migration that
  changes the database without approval.

## Prompt 3 — Integrate Supabase Authentication

- Verify Supabase access tokens server-side in NestJS.
- Implement an authentication guard and `@CurrentUser()` decorator.
- Derive the user ID from the verified token.
- Protect private endpoints and enforce user ownership.
- Keep existing users, accounts, and sessions working.
- Do not introduce another authentication provider.

## Prompt 4 — Migrate Backend Features

Move existing business logic into NestJS feature modules:

- Habits and completions.
- Planner and daily tasks.
- Goals, notes, and milestones.
- Analytics and related functionality.

Preserve existing behavior, validation, database relationships, date handling,
and user ownership. Add DTO validation, API documentation, and relevant tests.

## Prompt 5 — Connect the Frontend to NestJS

- Migrate the Next.js frontend feature by feature to the NestJS API.
- Create a centralized API client.
- Attach the Supabase access token to authenticated requests.
- Use TanStack Query for server state where appropriate.
- Keep Zustand for client/UI state.
- Preserve existing UI, interactions, and functionality.
- Remove Prisma and server-action dependencies only after replacements work.
- Test each migrated feature before moving to the next.

## Prompt 6 — Final Testing and Review

- Test all existing features and user flows.
- Check authentication, authorization, and data ownership.
- Verify database integrity and existing user data.
- Run frontend and backend tests.
- Test Docker development and production builds.
- Remove obsolete code and dependencies.
- Update project documentation and environment examples.
- Provide a final report covering completed work, remaining issues, security
  risks, and deployment steps.
