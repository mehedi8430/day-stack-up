# Backend Separation: Prompts 0–6

## Prompt 0 — Existing-project audit

The audit found that DayStackUp's Next.js app already contains the production
features and data layer: Supabase Auth, Prisma-backed Postgres access, and
user-scoped server actions. Those features depend on preserving authenticated
user checks and explicit `userId` filters in database queries.

The recommended migration approach was incremental: keep Next.js responsible
for the existing UI and business logic while introducing a separate NestJS API
as a foundation for future backend migration. The audit was read-only; it did
not change code or the production database.

## Prompt 1 — Monorepo setup

- Organized the project as npm workspaces: `apps/web` contains the existing
  Next.js app, and `apps/api` contains a NestJS service created with the
  official NestJS CLI.
- Added `GET /api/health` and a Next.js `/architecture-demo` page that calls
  the endpoint.
- Updated root scripts and Docker Compose for the separate web and API
  workspaces while retaining the PostgreSQL service and persistent volume.
- Updated `.env.example` and project documentation without overwriting real
  environment files.

The existing frontend features, authentication, and server actions remain in
the web app; business logic was not migrated to NestJS. No Prisma migrations
were run and no production database was modified.

## Prompt 2 — Integrate Prisma and PostgreSQL

- Added `@nestjs/config`, `@prisma/client`, and `@prisma/adapter-pg` to the API
  workspace and aligned the root Prisma CLI with the generated client version.
- Added a global `DatabaseModule` that owns one `PrismaService` for the API
  process. It connects with the Prisma 7 PostgreSQL adapter, reads
  `DATABASE_URL` or `SUPABASE_DATABASE_URL`, and fails startup clearly when
  neither is configured.
- Loaded the repository `.env` through `@nestjs/config` so the API and web app
  use the same datasource configuration.
- Added `GET /api/health/database`, a read-only readiness check that runs
  `SELECT 1` and returns 503 with a generic body when PostgreSQL is
  unreachable. The existing `GET /api/health` liveness response is unchanged.
- Wired the API Docker service to the Compose `db` host and made the image
  generate the Prisma Client during the build.
- Updated the API e2e suite to cover the liveness and readiness endpoints, and
  refreshed the README, API README, feature notes, and agent instructions.

The integration reused the existing schema and migration history. It did not
create, reset, or delete the database, run a migration, or change existing
data, relationships, or constraints. Database checks were read-only.

## Prompt 3 — Integrate Supabase Authentication

- Added a NestJS `AuthModule` that verifies Supabase access tokens by calling
  `auth.getUser(token)` through `@supabase/supabase-js` with session persistence
  and auto-refresh disabled.
- Added `SupabaseAuthGuard` and a `@CurrentUser()` decorator. The guard reads
  `Authorization: Bearer <token>`, verifies it, and attaches the authenticated
  user to the request; malformed, missing, or unverifiable tokens receive 401.
- Added `GET /api/auth/me` to return the verified user and
  `POST /api/auth/local-bootstrap` to satisfy local `auth.users` foreign keys.
  The bootstrap endpoint derives the user from the verified token, is guarded,
  and is a no-op unless `LOCAL_AUTH_BOOTSTRAP=1`.
- Kept `GET /api/health` and `GET /api/health/database` public. No other auth
  provider was introduced, and existing Supabase users and sessions are unchanged.

## Prompt 4 — Shared validation, API documentation, and feature migration

- Added Zod as the single source for API DTO validation and inferred types,
  covering weekly targets, dates, planner times and durations, milestone
  statuses, work-goal settings, Pomodoro ranges, and analytics date ranges.
- Bound `StandardSchemaValidationPipe` globally so only parameters with an
  explicit schema are validated.
- Configured factory-based Swagger documentation at `/api/docs`, with the JSON
  document at `/api/docs-json`.
- Ported the server-action domains into user-scoped Nest feature modules:
  - Habits and completions: initial data, create/update/delete/reorder,
    completion toggle/set, and notes.
  - Planner: task CRUD, reorder, and date move with active-session/time guards.
  - Milestones and settings: habit milestone CRUD/reorder and work-goal settings.
  - Focus: session lifecycle, Pomodoro phases, pause/resume/finish, heartbeat,
    and incremental time accounting.
  - Analytics: one overview endpoint that composes habits, planner, and settings
    services without issuing direct Prisma queries.

Every product query is scoped by the authenticated `userId`. No database
migration has been run and no production data has been changed.

## Prompt 5 — Connect the frontend to NestJS

- Added a centralized web API client with `serverApi` for server components and
  `browserApi` for browser calls through the `/backend` rewrite. Both attach the
  Supabase access token and share response/input types with the API contracts.
- Migrated home, calendar, planner, milestones, settings, focus, and analytics
  surfaces feature by feature; Zustand still owns client/UI state and optimistic
  rollback, while TanStack Query owns component mutations.
- Removed all web server actions, the web Prisma client, and web Prisma
  dependencies. Local `auth.users` bootstrap now happens through the guarded API
  endpoint after login; Docker Compose sets `LOCAL_AUTH_BOOTSTRAP=1` on the API
  service rather than the web service.

## Prompt 6 — Final testing, review, and handoff

### Verification evidence

- `npm run test`: web 100 tests (84 pass, 16 skipped, 0 fail) and API 78 pass.
  The skipped web tests are opt-in HTTP contract checks that require both
  `API_E2E=1` and an explicit `API_BASE_URL`.
- `npm run test:e2e:api`: 7 pass, covering liveness, read-only database
  readiness, missing-token 401s, and a tampered-token 401 on a private route.
  Seven additional two-user isolation tests are skipped by default; run
  `API_ISOLATION_E2E=1 npm run test:e2e:api` against local Docker Postgres to
  exercise them. They seed two synthetic users, assert that user A cannot read
  or mutate user B's habits, completions, planner tasks, milestones, settings,
  or focus sessions, and remove only those synthetic rows. A mutation check
  confirmed the completion test fails with a 500 and a
  `completions_habit_id_date_key` violation when the ownership guard is removed.
- Local API contract runs passed feature by feature on explicit ports: habits
  5/5, planner 6/6, milestones 13/13, plus settings/focus/analytics checks.
- `npm run lint`: 0 errors. One pre-existing unused `activeCount` warning remains
  in `apps/web/src/app/planner/_components/planner-stats-sidebar.tsx`.
- `npm run build`: web and API compile successfully. Next.js 16.4.3 prints a
  security-advisory nudge on the first build; retrying the same command continues
  the build. No upgrade was applied.
- `npm run db:validate` passes; `npm run db:status` reports 10 migrations and a
  schema that is up to date. No migration was created, applied, reset, or
  deployed.
- `docker compose config`, `docker compose up -d --build`, and `docker compose ps`
  leave `web`, `api`, and `db` running with `api` healthy. The first rebuild was
  unhealthy because old anonymous `node_modules` volumes predated the new
  Swagger/TanStack dependencies; clearing only the app cache volumes (not the
  Postgres volume) and recreating the app containers resolved it.
- HTTP checks: `/api/health` returns `{"status":"ok"}`, unauthenticated
  `/api/habits/initial-data` returns 401, and `/architecture-demo` returns 200.
- Database row counts after the opt-in isolation e2e: habits 2, completions 1,
  daily planner tasks 15, focus sessions 11, milestones 0, habit schedules 2,
  user settings 1, and local auth users 1. All synthetic rows were removed; no
  real user row was changed. The planner count is 15 rather than the earlier 14
  because of a pre-existing real-user task created by an earlier contract run in
  this session, before the review fixes.

### Whole-branch review

The final diff was reviewed against the plan and spec, with special attention
to per-user isolation, 401 behavior, effective-dated weekly targets, planner
focus guards, preserved optimistic UI behavior, and the absence of web Prisma.
The reviewer found no Critical issues. It found two Important gaps: completion
endpoints did not verify that the supplied habit belonged to the authenticated
user, and no executable two-user isolation test existed. Both were fixed with
RED→GREEN coverage: the completion ownership guard in
`apps/api/src/features/habits/habits.service.ts` and the opt-in DB-backed
`apps/api/test/user-isolation.e2e-spec.ts`. The reviewer's five minors were
ledgered and deferred with reasons, apart from the deployment documentation
clarification applied here. The full outcome is recorded in
`.superpowers/sdd/2026-11-21-nestjs-feature-migration/progress.md`.
All work in this prompt remains uncommitted at the human partner's request.

### Security notes

- Supabase Auth is still the only identity provider. The API verifies each
  access token with `auth.getUser(token)` and rejects missing, malformed, or
  expired tokens on private endpoints.
- Runtime isolation is explicit: every API Prisma query, including focus
  accounting SQL, scopes by the authenticated `userId`. RLS remains
  defense-in-depth.
- No Supabase service role key is used. `LOCAL_AUTH_BOOTSTRAP` is API-side and
  must stay unset or `0` in production.
- `POST /api/auth/local-bootstrap` derives the user from the verified token; it
  cannot accept another user's id in the request body.
- Health endpoints remain public by design and expose no user data.

### Deployment steps

1. Provide `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
   `API_BASE_URL` to the web app; `API_BASE_URL` is an origin and the client
   appends `/api`. Set it before `next build` too, because the `/backend`
   rewrite is resolved at build time. Docker's `next dev` reads it at runtime.
2. Provide the same Supabase URL/anon key to the API plus `DATABASE_URL` or
   `SUPABASE_DATABASE_URL` for the shared Prisma datasource.
3. Deploy the NestJS API separately, keep `LOCAL_AUTH_BOOTSTRAP` disabled, and
   let the Next `/backend` rewrite carry browser traffic to `/api`.
4. Apply schema changes only through root-level Prisma migrations with
   `npm run db:deploy`; never run migrations from the API workspace.

### Remaining issues

- Next.js 16.4.3's security advisory nudge remains until an explicit
  `next upgrade --agent=security` is run; it was intentionally not applied.
- `npm audit` reports 17 dependency advisories (2 low, 10 moderate, 5 high).
  No automatic audit fix was run.
- The one pre-existing lint warning in the planner stats sidebar is unchanged.
- HTTP contract tests remain opt-in so the default suite needs no running API.
