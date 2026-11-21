# NestJS Feature Migration (Prompts 3–6) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Supabase-token verification and all backend data behavior from Next.js server actions into the NestJS API, then switch the existing UI to that API and finish with full verification and documentation.

**Architecture:** Add a custom Nest auth guard and `@CurrentUser()` decorator backed by Supabase Auth, then port each server-action domain into user-scoped Nest feature services and controllers. Keep Next.js as the UI shell: server components fetch through a server-side API client, while Zustand stores call a browser API client through a same-origin Next rewrite; TanStack Query owns server-state mutations where a component previously called an action directly.

**Tech Stack:** NestJS 12 (ESM), Prisma 7 + `PrismaPg`, Supabase Auth / `@supabase/supabase-js`, Zod + `StandardSchemaValidationPipe`, `@nestjs/swagger`, Next.js 16 App Router, React 19, Zustand, TanStack Query, Vitest, oxlint/ESLint.

**Spec:** `docs/superpowers/specs/2026-11-21-nestjs-backend-migration.md`

## Global Constraints

- Never reset, recreate, or delete the database or its migrations.
- Do not run production migrations without explicit approval.
- Do not deploy or perform destructive production operations without explicit approval.
- Supabase Auth remains the only authentication provider. Existing users, accounts, and sessions must keep working.
- Every data query must be scoped to the authenticated `userId`. RLS remains defense-in-depth, not the runtime mechanism.
- Preserve existing tables, relationships, constraints, migration history, date handling, validation behavior, and user ownership rules.
- Preserve the existing Next.js UI, interactions, and features while replacing backend dependencies incrementally.
- Keep Zustand for client/UI state. Use TanStack Query for server state where appropriate.
- Do not remove Prisma or server-action dependencies until their replacements are working and tested.
- Follow the existing monorepo conventions: npm workspaces, ESM NestJS (`*.js` relative imports), Vitest, oxlint, Prettier.
- Read the relevant NestJS and Next.js documentation under `node_modules` before using APIs that may have changed.

## Review Focus

- A valid token for user A must never read or mutate user B's rows; every Prisma query uses the authenticated `userId`, including raw SQL in focus accounting.
- An expired, malformed, or missing bearer token must get 401 on every private endpoint, while `/api/health` stays public.
- Weekly-target changes and completions must keep the existing Saturday–Friday effective-date behavior and UTC date keys.
- Planner task deletion/move guards for active focus sessions and logged time must remain intact.
- After the frontend migration, all pages must still render with the same initial data and optimistic rollback behavior; no web code may query Prisma directly.

---

### Task 1: Supabase auth verification, guard, and current-user decorator

**Files:**
- Modify: `apps/api/package.json`, `apps/api/src/app.module.ts`, `apps/api/src/main.ts`
- Create: `apps/api/src/auth/auth.module.ts`, `apps/api/src/auth/supabase-auth.service.ts`, `apps/api/src/auth/supabase-auth.service.spec.ts`, `apps/api/src/auth/supabase-auth.guard.ts`, `apps/api/src/auth/supabase-auth.guard.spec.ts`, `apps/api/src/auth/current-user.decorator.ts`, `apps/api/src/auth/auth.types.ts`, `apps/api/src/auth/auth.controller.ts`, `apps/api/src/auth/auth.controller.spec.ts`
- Modify: `apps/api/test/app.e2e-spec.ts`

**Interfaces:**
- Consumes: `ConfigService` from the existing global `ConfigModule`.
- Produces: `AuthenticatedUser { id: string; email: string | null }`; `SupabaseAuthGuard`; `CurrentUser()`; `GET /api/auth/me`; `POST /api/auth/local-bootstrap`.

- [x] **Step 1: Write failing tests**

Create unit tests that assert:
- `SupabaseAuthService.verify(token)` calls `supabase.auth.getUser(token)` and returns `{ id, email }`; a Supabase error or missing user throws `UnauthorizedException`.
- `SupabaseAuthGuard` allows a request with a valid `Authorization: Bearer <token>` and puts the verified user on `request.user`; it rejects missing, malformed, or non-Bearer headers with 401, and rejects a failed verification with 401.
- `AuthController.me()` returns the injected current user.
- `AuthController.localBootstrap()` inserts into `auth.users` only when `LOCAL_AUTH_BOOTSTRAP=1`, and is a no-op otherwise.
- e2e: `/api/health` remains public; `/api/auth/me` returns 401 without a token.

- [x] **Step 2: Run tests and verify RED**

Run: `npm run test --workspace @daystackup/api -- src/auth`
Expected: FAIL because the auth files do not exist.

- [x] **Step 3: Implement auth**

Add `@supabase/supabase-js` to the API. Read `SUPABASE_URL` (fallback `NEXT_PUBLIC_SUPABASE_URL`) and `SUPABASE_ANON_KEY` (fallback `NEXT_PUBLIC_SUPABASE_ANON_KEY`) through `ConfigService`. Create the client per verification call with `auth.persistSession: false`, `auth.autoRefreshToken: false`. Implement a guard that reads the bearer token, calls the service, and attaches the user. Implement `CurrentUser()` with `createParamDecorator`. Register `AuthModule`; leave health public. Add `GET auth/me`. Add local-only bootstrap endpoint that uses `PrismaService.$executeRaw` with the same `ON CONFLICT DO NOTHING` SQL as the current web helper, gated by `LOCAL_AUTH_BOOTSTRAP=1`.

- [x] **Step 4: Run tests and verify GREEN**

Run: `npm run test --workspace @daystackup/api -- src/auth`
Expected: PASS.

- [x] **Step 5: Run e2e and lint**

Run: `npm run test:e2e:api && npm run lint --workspace @daystackup/api`
Expected: PASS; health public and protected me route 401.

### Task 2: Shared API validation, OpenAPI, and domain contracts

**Files:**
- Modify: `apps/api/package.json`, `apps/api/src/main.ts`
- Create: `apps/api/src/common/api-contracts.ts`, `apps/api/src/common/api-contracts.spec.ts`, `apps/api/src/common/zod-schemas.ts`
- Modify: `docs/monorepo-migration-summary.md`

**Interfaces:**
- Consumes: Zod and `StandardSchemaValidationPipe`; Nest OpenAPI docs.
- Produces: exported DTO schemas/types for habits, planner, milestones, settings, focus, and analytics; Swagger UI at `/api/docs`; JSON document at `/api/docs-json`.

- [x] **Step 1: Write failing tests**

Test Zod schemas in `api-contracts.spec.ts` with representative valid/invalid payloads: weekly target 1–7 only, planner time `HH:mm`, non-empty titles, milestone status enum, settings ranges (15–1440 minutes in 15-minute steps, 1–7 workdays), Pomodoro ranges, date strings `YYYY-MM-DD`.

- [x] **Step 2: Run tests and verify RED**

Run: `npm run test --workspace @daystackup/api -- src/common`
Expected: FAIL because schemas do not exist.

- [x] **Step 3: Add validation and docs**

Install `zod` and `@nestjs/swagger`. Bind `StandardSchemaValidationPipe` globally in `main.ts`. Configure Swagger with factory-based `SwaggerModule.setup('docs', ...)` under the existing `/api` global prefix. Schemas are the single source of validation and inferred DTO types.

- [x] **Step 4: Run tests, lint, and build**

Run: `npm run test --workspace @daystackup/api -- src/common && npm run lint --workspace @daystackup/api && npm run build --workspace @daystackup/api`
Expected: PASS.

### Task 3: Habits and completions feature module

**Files:**
- Create: `apps/api/src/features/habits/habits.module.ts`, `habits.service.ts`, `habits.controller.ts`, `habits.mapper.ts`, `habits.service.spec.ts`, `habits.controller.spec.ts`
- Modify: `apps/api/src/app.module.ts`
- Create: `apps/web/scripts/api-habits-contract.test.mjs` (HTTP contract test run against local API when `API_E2E=1`; skipped otherwise)

**Interfaces:**
- Produces: `GET /habits/initial-data`, `POST /habits`, `PATCH /habits/:id`, `DELETE /habits/:id`, `POST /habits/reorder`, `POST /habits/completions/toggle`, `POST /habits/completions/set`, `PATCH /habits/:id/notes`.
- `HabitInitialData { user: {id,email}|null; habits: Habit[]; completions: CompletionRow[]; schedules: HabitScheduleRow[] }`.

- [x] **Step 1: Write failing service tests**

Cover: every Prisma `where` includes `userId`; invalid weekly target returns the exact existing error; add-habit writes habit + first schedule in one transaction; update with a changed target writes/consolidates the current Saturday–Friday schedule; completion toggle and set use existing UTC date handling and user scoping.

- [x] **Step 2: Run tests and verify RED**

Run: `npm run test --workspace @daystackup/api -- src/features/habits`
Expected: FAIL because the module does not exist.

- [x] **Step 3: Implement habits module**

Port the logic from `apps/web/src/app/actions/habit.actions.ts` using `PrismaService`, `CurrentUser`, and Zod DTOs. Keep the existing success/error shapes. No `revalidatePath` in the API.

- [x] **Step 4: Run tests and verify GREEN**

Run: `npm run test --workspace @daystackup/api -- src/features/habits`
Expected: PASS.

- [x] **Step 5: Run HTTP contract test**

Run: `API_E2E=1 node --test apps/web/scripts/api-habits-contract.test.mjs`
Expected: protected endpoint returns 401 without a token; invalid body returns 400 with a valid token setup supplied by the test harness.

### Task 4: Planner feature module

**Files:**
- Create: `apps/api/src/features/planner/planner.module.ts`, `planner.service.ts`, `planner.controller.ts`, `planner.mapper.ts`, `planner.service.spec.ts`
- Modify: `apps/api/src/app.module.ts`
- Create: `apps/web/scripts/api-planner-contract.test.mjs`

**Interfaces:**
- Produces: `GET /planner/tasks?from=&to=`, `POST /planner/tasks`, `PATCH /planner/tasks/:id`, `DELETE /planner/tasks/:id`, `POST /planner/tasks/reorder`, `POST /planner/tasks/:id/move`.
- `PlannerTask` and `PlannerTaskPatch` match `apps/web/src/lib/planner-types.ts`.

- [x] **Step 1: Write failing tests**

Cover: user-scoped date-range read; time parse validation; duration validation; delete and move reject tasks with open focus sessions or logged time; move resets status/position; all updates set `updatedAt`.

- [x] **Step 2: Run tests and verify RED**

Run: `npm run test --workspace @daystackup/api -- src/features/planner`
Expected: FAIL.

- [x] **Step 3: Implement planner module**

Port `apps/web/src/app/actions/planner.actions.ts`, including `parsePlannerTime`/`formatPlannerTime` behavior anchored at 1970-01-01 UTC. Use Zod DTOs.

- [x] **Step 4: Run tests and HTTP contract**

Run: `npm run test --workspace @daystackup/api -- src/features/planner && API_E2E=1 node --test apps/web/scripts/api-planner-contract.test.mjs`
Expected: PASS; missing token 401, invalid body 400.

### Task 5: Milestones and settings feature modules

**Files:**
- Create: `apps/api/src/features/milestones/milestones.module.ts`, `milestones.service.ts`, `milestones.controller.ts`, `milestones.service.spec.ts`
- Create: `apps/api/src/features/settings/settings.module.ts`, `settings.service.ts`, `settings.controller.ts`, `settings.service.spec.ts`
- Modify: `apps/api/src/app.module.ts`
- Create: `apps/web/scripts/api-settings-contract.test.mjs`

**Interfaces:**
- Produces: `GET /milestones/habits/:habitId`, `POST /milestones/habits/:habitId`, `PATCH /milestones/:id`, `DELETE /milestones/:id`, `POST /milestones/habits/:habitId/reorder`; `GET /settings/work-goals`, `PUT /settings/work-goals`.

- [x] **Step 1: Write failing tests**

Cover: milestone reads verify habit ownership; create appends to `sortOrder`; update/delete/reorder scope by `userId`; settings return defaults when absent and reject the exact invalid-settings message from the web action; upsert key is `(userId,key)`.

- [x] **Step 2: Run tests and verify RED**

Run: `npm run test --workspace @daystackup/api -- src/features/milestones src/features/settings`
Expected: FAIL.

- [x] **Step 3: Implement modules**

Port the two action files and settings parse/default helpers. Preserve date-only mapping and validation messages.

- [x] **Step 4: Run tests and HTTP contract**

Run: `npm run test --workspace @daystackup/api -- src/features/milestones src/features/settings && API_E2E=1 node --test apps/web/scripts/api-settings-contract.test.mjs`
Expected: PASS.

### Task 6: Focus feature module

**Files:**
- Create: `apps/api/src/features/focus/focus.module.ts`, `focus-accounting.ts`, `focus-timer.ts`, `focus.service.ts`, `focus.controller.ts`, `focus.mapper.ts`, `focus-accounting.spec.ts`, `focus.service.spec.ts`
- Modify: `apps/api/src/app.module.ts`
- Create: `apps/web/scripts/api-focus-contract.test.mjs`

**Interfaces:**
- Produces: `GET /focus/active`; `POST /focus/sessions`; `POST /focus/sessions/:id/pomodoro/start|advance|break|stop`; `POST /focus/sessions/:id/pause|resume|finish|heartbeat`.
- `FocusMutationResult { session: FocusSession; taskUpdates: PlannerTaskPatch[] }`.

- [x] **Step 1: Write failing tests**

Copy/adapt the existing web focus timer/accounting tests to the API: elapsed time clamping, minute sync watermark, raw `FOR UPDATE` lock with `user_id`, compare-and-swap task increment, and Pomodoro phase transitions. Add service tests asserting every session/task query is user-scoped and finish/heartbeat preserve task updates.

- [x] **Step 2: Run tests and verify RED**

Run: `npm run test --workspace @daystackup/api -- src/features/focus`
Expected: FAIL.

- [x] **Step 3: Implement focus module**

Port `apps/web/src/app/actions/focus.actions.ts`, `focus-accounting.ts`, and `focus-timer.ts`. Replace `revalidateFocusPaths` with no-op; return the same result shape. Keep all transactions and raw SQL user-scoped.

- [x] **Step 4: Run tests and HTTP contract**

Run: `npm run test --workspace @daystackup/api -- src/features/focus && API_E2E=1 node --test apps/web/scripts/api-focus-contract.test.mjs`
Expected: PASS; invalid Pomodoro durations 400, missing token 401.

### Task 7: Analytics overview endpoint

**Files:**
- Create: `apps/api/src/features/analytics/analytics.module.ts`, `analytics.service.ts`, `analytics.controller.ts`, `analytics.service.spec.ts`
- Modify: `apps/api/src/app.module.ts`
- Create: `apps/web/scripts/api-analytics-contract.test.mjs`

**Interfaces:**
- Consumes: `HabitsService`, `PlannerService`, `SettingsService`.
- Produces: `GET /analytics/overview?from=&to=` returning `{ habits, completions, schedules, plannerTasks, workGoals }`.

- [x] **Step 1: Write failing tests**

Assert service composes exactly the three underlying services and scopes date range; assert endpoint requires auth and passes validated dates.

- [x] **Step 2: Run tests and verify RED**

Run: `npm run test --workspace @daystackup/api -- src/features/analytics`
Expected: FAIL.

- [x] **Step 3: Implement analytics module**

Compose existing services; do not add new direct Prisma queries. Keep the response shape compatible with current analytics page props.

- [x] **Step 4: Run tests and HTTP contract**

Run: `npm run test --workspace @daystackup/api -- src/features/analytics && API_E2E=1 node --test apps/web/scripts/api-analytics-contract.test.mjs`
Expected: PASS.

### Task 8: Frontend API clients, rewrite, and TanStack Query provider

**Files:**
- Modify: `apps/web/package.json`, `apps/web/next.config.mjs`, `apps/web/src/app/layout.tsx`
- Create: `apps/web/src/lib/api/contracts.ts`, `apps/web/src/lib/api/client.ts`, `apps/web/src/lib/api/server.ts`, `apps/web/src/lib/api/browser.ts`, `apps/web/src/components/query-provider.tsx`
- Create: `apps/web/scripts/api-client.test.mjs`

**Interfaces:**
- Produces: typed `serverApi` and `browserApi` exposing all endpoint calls; `ApiError { status, message }`; `/backend/:path*` rewrite to `${API_BASE_URL}/api/:path*`.

- [x] **Step 1: Write failing test**

`api-client.test.mjs` asserts endpoint path builders and that `createApiClient` sends `Authorization: Bearer <token>`, JSON content type, and throws `ApiError` with the server message for non-2xx responses. Use a local mock `fetch`.

- [x] **Step 2: Run test and verify RED**

Run: `npm run test --workspace @daystackup/web -- api-client`
Expected: FAIL because the client does not exist.

- [x] **Step 3: Implement clients and provider**

Add `@tanstack/react-query`. Implement a request factory in `client.ts`; `server.ts` reads the access token from Supabase server session and uses `API_BASE_URL`; `browser.ts` reads the browser session and calls same-origin `/backend`. Add the Next rewrite and wrap the app in `QueryClientProvider` using the Next 16 documented per-render client pattern. Keep the browser token refresh implicit by calling `supabase.auth.getSession()` immediately before each request.

- [x] **Step 4: Run tests, lint, and build**

Run: `npm run test --workspace @daystackup/web -- api-client && npm run lint --workspace @daystackup/web && npm run build --workspace @daystackup/web`
Expected: PASS.

### Task 9: Migrate habit/calendar/home reads and mutations

**Files:**
- Modify: `apps/web/src/app/page.tsx`, `apps/web/src/app/calendar/page.tsx`, `apps/web/src/app/habits/page.tsx`, `apps/web/src/app/analytics/page.tsx`, `apps/web/src/app/_components/home-dashboard.tsx`, `apps/web/src/app/calendar/_components/greeting.tsx`, `apps/web/src/app/calendar/_components/calendar-grid.tsx`, `apps/web/src/app/analytics/_components/analytics.tsx`, `apps/web/src/stores/habit.store.ts`, `apps/web/src/app/layout.tsx`, `apps/web/src/components/global-focus-timer.tsx`
- Create: `apps/web/scripts/api-habits-contract.test.mjs` (extend if needed)

**Interfaces:**
- Consumes: `serverApi.getInitialData()`, `serverApi.getActiveFocusSession()`, `browserApi.habits.*`, `browserApi.focus.getActive()`.
- Produces: same props into existing components; no direct action/Prisma imports.

- [x] **Step 1: Write failing contract assertions**

Extend the habits HTTP contract test to assert the `initial-data` response shape and that completions/schedules use date-only keys.

- [x] **Step 2: Run test and verify RED**

Run: `API_E2E=1 node --test apps/web/scripts/api-habits-contract.test.mjs`
Expected: FAIL on shape assertions not yet implemented in web wiring.

- [x] **Step 3: Replace web imports**

Server pages call `serverApi`. Client stores call `browserApi`. Move `CompletionRow` type to `lib/api/contracts.ts`; update type-only imports. Keep optimistic updates and rollback unchanged.

- [x] **Step 4: Run verification**

Run: `npm run test && npm run lint && npm run build`
Expected: PASS.

### Task 10: Migrate planner feature

**Files:**
- Modify: `apps/web/src/app/planner/page.tsx`, `apps/web/src/stores/planner.store.ts`, `apps/web/scripts/api-planner-contract.test.mjs`

**Interfaces:**
- Consumes: `serverApi.getPlannerTasks(from,to)`, `browserApi.planner.*`.

- [x] **Step 1: Write/adjust failing contract assertions**

Assert create/update/move error messages from the API are surfaced unchanged to the store.

- [x] **Step 2: Run test and verify RED**

Run: `API_E2E=1 node --test apps/web/scripts/api-planner-contract.test.mjs`
Expected: FAIL before store/error mapping changes.

- [x] **Step 3: Replace planner action calls**

Use `serverApi`/`browserApi`; preserve week request IDs, optimistic updates, and rollback.

- [x] **Step 4: Run verification**

Run: `npm run test && npm run lint && npm run build`
Expected: PASS.

### Task 11: Migrate milestones, settings, and focus UI

**Files:**
- Modify: `apps/web/src/app/habits/[habitId]/milestones/page.tsx`, `apps/web/src/app/habits/[habitId]/milestones/_components/milestone-manager.tsx`, `apps/web/src/app/habits/[habitId]/milestones/_components/milestone-form.tsx`, `apps/web/src/app/settings/page.tsx`, `apps/web/src/app/settings/_components/settings-form.tsx`, `apps/web/src/stores/focus.store.ts`, `apps/web/src/components/global-focus-timer.tsx`
- Extend: API contract tests for settings/focus

**Interfaces:**
- Consumes: `serverApi.getHabitMilestones()`, `serverApi.getWorkGoalSettings()`, `browserApi.milestones.*`, `browserApi.settings.*`, `browserApi.focus.*`.

- [x] **Step 1: Write failing tests**

Contract tests assert exact validation error messages and focus result shape. Settings form test (via build-time type check plus contract test) asserts mutation uses `useMutation`.

- [x] **Step 2: Run tests and verify RED**

Run: `API_E2E=1 node --test apps/web/scripts/api-settings-contract.test.mjs apps/web/scripts/api-focus-contract.test.mjs`
Expected: FAIL before UI wiring.

- [x] **Step 3: Replace action calls and add TanStack Query mutations**

Use `useMutation` in `SettingsForm` and milestone manager for save/update/delete/reorder mutations; keep Zustand for focus/timer client state and call `browserApi.focus.*` from the store. Keep all toasts and dialog flows.

- [x] **Step 4: Run verification**

Run: `npm run test && npm run lint && npm run build`
Expected: PASS.

### Task 12: Migrate analytics and remove obsolete server actions/Prisma from web

**Files:**
- Modify: `apps/web/src/app/analytics/page.tsx`, `apps/web/src/app/api/auth/login/route.ts`, `apps/web/src/lib/auth.ts`
- Delete: `apps/web/src/app/actions/*.ts`, `apps/web/src/lib/prisma.ts`
- Modify: `apps/web/package.json`, `docker-compose.yml`, `.env.example` (if present), `README.md`, `apps/web/README.md`, `apps/api/README.md`, `docs/all_features.md`, `docs/monorepo-migration-summary.md`

**Interfaces:**
- Consumes: `serverApi.getAnalyticsOverview(from,to)`, `serverApi.localBootstrap()`.

- [x] **Step 1: Write failing tests**

Contract test asserts analytical overview shape and that login bootstrap call is no longer using web Prisma (grep-based assertion in `api-client.test.mjs`).

- [x] **Step 2: Run tests and verify RED**

Run: `npm run test --workspace @daystackup/web -- api-client`
Expected: FAIL until action imports are gone.

- [x] **Step 3: Remove old data layer**

Route analytics page through `serverApi.getAnalyticsOverview`. Route local bootstrap through API endpoint. Delete action files and web Prisma client; remove `@prisma/client` and `@prisma/adapter-pg` from web dependencies. Add `LOCAL_AUTH_BOOTSTRAP=1` to the API Compose environment. Update docs/environment examples.

- [x] **Step 4: Run verification**

Run: `npm run test && npm run lint && npm run build && npm run db:status`
Expected: PASS; database status still up to date; no migration applied.

### Task 13: Docker and full-stack verification

**Files:**
- Modify: `docker-compose.yml`, `Dockerfile` only if build verification requires it
- Create: `apps/api/test/auth-flow.e2e-spec.ts`

**Interfaces:**
- Consumes: all endpoints from Tasks 1–7.

- [x] **Step 1: Write failing e2e tests**

Add tests that assert public health, protected endpoint 401 without token, and that protected endpoints reject a tampered bearer token. Use `supertest` against the Nest app.

- [x] **Step 2: Run tests and verify RED**

Run: `npm run test:e2e:api`
Expected: FAIL before the app auth wiring is complete.

- [x] **Step 3: Verify Docker**

Run: `docker compose config >/dev/null && docker compose up -d --build && docker compose ps`
Expected: web, api, db running; api healthy.

- [x] **Step 4: Verify HTTP and database integrity**

Run: `curl -fsS http://localhost:3001/api/health`, `curl -s -o /dev/null -w '%{http_code}' http://localhost:3001/api/habits/initial-data`, `curl -fsS http://localhost:3000/architecture-demo`, and `npm run db:status`.
Expected: liveness ok, protected endpoint 401, web page 200, schema up to date; DB row counts unchanged from Prompt 2 baseline.

### Task 14: Final review, documentation, and report

**Files:**
- Modify: `docs/monorepo-migration-summary.md`, `README.md`, `docs/all_features.md`, `AGENTS.md` if architecture descriptions changed

**Interfaces:**
- Consumes: ledger and final diff from Tasks 1–13.

- [x] **Step 1: Run full verification**

Run: `npm run test && npm run test:e2e:api && npm run lint && npm run build && npm run db:validate && npm run db:status`
Expected: PASS; no migration applied.

- [x] **Step 2: Whole-branch review**

Dispatch a fresh reviewer over the full branch diff with this plan and spec. Re-grade findings by user impact; fix Critical/Important with RED→GREEN tests; ledger minors as deferred.

- [x] **Step 3: Update documentation**

Add Prompt 3–6 sections to `docs/monorepo-migration-summary.md`, including auth model, endpoint groups, frontend migration order, verification evidence, remaining issues, security notes, and deployment steps. Keep `docs/all_features.md` accurate.

- [x] **Step 4: Final ledger and report**

Record final test commands and results, all rulings, deferred minors, and the final state. Do not commit unless the human partner explicitly asks.
