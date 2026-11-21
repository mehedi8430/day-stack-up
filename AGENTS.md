# AGENTS.md

## Purpose
This repository is an npm-workspaces monorepo. `apps/web` is a Next.js 16 daily habit tracker with Supabase-backed authentication, multi-user data isolation, a home progress dashboard, habit calendar, planner, milestones, and analytics dashboard. `apps/api` is a NestJS service with liveness and read-only database readiness checks; it shares the root Prisma schema and PostgreSQL database. Preserve the existing web functionality and data/auth constraints when working in either app.

## Project summary
- Frameworks: Next.js 16 (App Router) and NestJS
- UI: React 19 + TypeScript
- Styling: Tailwind CSS v4 + shadcn/ui primitives
- Data: Prisma Client (`@prisma/client` + `@prisma/adapter-pg`) over Supabase Postgres
- Auth: Supabase Auth (`@supabase/ssr`)
- Schema & migrations: Prisma (`prisma/schema.prisma` + `prisma/migrations/`); RLS/CHECK constraints live in migration SQL
- State: Zustand for optimistic local state
- Charts: Recharts
- Drag/drop: dnd-kit
- Date utilities: date-fns

## Repository map
- `apps/web/src/app/` — Next.js pages, auth endpoints, and existing server actions
- `apps/web/src/components/` — shared UI like header, back button, and UI primitives
- `apps/web/src/lib/` — shared types, date helpers, Prisma client, and Supabase auth helpers
- `apps/web/src/stores/` — Zustand state for optimistic updates
- `apps/web/src/proxy.ts` — route protection for authenticated pages
- `apps/api/src/` — NestJS API; health endpoints and shared Prisma database access
- `prisma/` — shared Prisma schema and migration history
- `docs/` — features and design notes, including [progress calculation notes](docs/analytics-progress.md)

## Core product behavior
- Habit data is scoped per user. Runtime isolation is enforced by an explicit `userId` filter in every Prisma query (`auth.uid()` RLS policies remain in the migrations as defense-in-depth).
- The home page is the progress dashboard; users track today's habits there and can open the dedicated calendar at `/calendar`.
- Habit completion is driven by `habits` + `completions` rows and shared through the Zustand store.
- Planner and analytics read their own tables through the Prisma client and compute aggregates server-side; analytics reuses the habit and planner server actions rather than querying directly.
- The daily planner stores concrete per-date tasks in `daily_planner_tasks`; the week strip on the planner page is a client-side grouping of those tasks by date.
- Notes are stored on the `habits` table, not on individual completion rows.
- Each habit has a weekly target (1–7 days/week, 7 = daily). Current target lives on `habits.weekly_target`; changes are versioned effective-dated from the start of the current Saturday–Friday week in `habit_schedules`, and progress math replays that history — see `docs/analytics-progress.md`.
- Calendar rows only appear when the visible range overlaps the habit's creation date; pre-creation dates are not checkable. Calendar done counters sum each eligible date's effective weekly-target share (`weekly target / 7`) and round the range total for display.
- Mood/behavior/analytics rely on server-side computed data, not ad hoc client-only logic.

## Important architecture patterns
### 1) Server actions are the data layer
Most mutating logic remains in `apps/web/src/app/actions/*.ts` and is called from either server components or client code. Server actions read and write through the Prisma client (`apps/web/src/lib/prisma.ts`) and use Supabase only for authentication. Keep data changes there until a separately approved API migration.

Examples:
- `apps/web/src/app/actions/habit.actions.ts` handles habits and completions.
- Keep `revalidatePath("/")` and other invalidation calls after successful mutation.
- Always check for authenticated user state and return a consistent `success`/`error` shape when appropriate.
- Always scope Prisma queries by the authenticated `userId` (e.g. `where: { id, userId: user.id }`).

### 2) Zustand is used for optimistic UI updates
`apps/web/src/stores/habit.store.ts` updates local state optimistically and rolls back on server error. When changing behavior tied to habits or completions:
- update the Zustand store if a UI action should feel instant
- preserve rollback logic on failure
- avoid duplicating queries or data derivation in multiple places

### 3) Protected routes are enforced via proxy and server-side auth checks
- `apps/web/src/proxy.ts` protects authenticated app routes, including `"/"`, `"/calendar"`, and `"/analytics"`.
- When adjusting auth or route behavior, keep the redirect pattern consistent.
- For server components, prefer `createClient()` from `apps/web/src/lib/supabase/server.ts` and explicit user checks.

### 4) Database changes should be migration-first
If a feature requires a schema change:
- edit `prisma/schema.prisma` and create a migration with `npx prisma migrate dev` (local); apply with `npm run db:deploy`
- keep Prisma's timestamp migration naming (existing convention)
- prefer incremental changes with clear intent
- do not edit historical migration files casually unless there is a very specific reason
- Note: Supabase Auth handles sessions only; runtime data queries use the Prisma Client (`@prisma/client` + `@prisma/adapter-pg`). RLS/CHECK constraints are hand-written in migration SQL (Prisma cannot model them). Every Prisma query must scope by `userId`.
- The root production build runs `prisma generate` before building the web workspace. Keep this so a fresh install has the generated client; otherwise the build fails with `Cannot find module '.prisma/client/default'`.
- `prisma.config.ts` must resolve the datasource URL without throwing when the database env vars are absent, so `prisma generate` (and the build) works on a host like Vercel before runtime env is configured. Read the variables directly (`process.env.DATABASE_URL ?? process.env.SUPABASE_DATABASE_URL ?? ""`) instead of Prisma's `env()` helper, which raises `PrismaConfigEnvError` during config load and fails the build. The runtime still needs `DATABASE_URL` or `SUPABASE_DATABASE_URL` set.

### 5) NestJS shares the Prisma client configuration
- `apps/api/src/database/` owns a global `DatabaseModule` with one `PrismaService` (a `PrismaClient` using `PrismaPg`) for the API process lifetime.
- `ConfigModule` loads the repository `.env`; the API prefers `DATABASE_URL`, then `SUPABASE_DATABASE_URL`, and fails startup if neither is set.
- `GET /api/health` is liveness only. `GET /api/health/database` runs a read-only `SELECT 1` and returns 503 with a generic body when PostgreSQL is unreachable.
- Do not run migrations from the API workspace. Schema and migration changes stay root-level and migration-first.

## Development commands
Run these from the project root:
- `npm install` — install dependencies
- `npm run dev` — generate Prisma Client and start local Next.js dev server
- `npm run dev:api` — start the NestJS API (run `npm run prisma:generate` after schema changes)
- `npm run build` — generate Prisma Client and build both workspaces
- `npm start` — run production build
- `npm run lint` — lint both workspaces

`npm run test` runs web calculation tests and NestJS unit tests. `npm run test:e2e:api` verifies the liveness and read-only database readiness endpoints; it needs the local Docker Postgres.

## Coding conventions
- Prefer TypeScript types already defined in `apps/web/src/lib/types.ts` and related modules.
- Keep components small and focused; route-specific UI should stay near the relevant page folder.
- Use existing shadcn/ui patterns instead of inventing new UI primitives when the repo already has them.
- Keep Tailwind class names consistent with the project’s current styling conventions.
- Avoid broad refactors unless directly related to the task.
- Prefer minimal, local edits over “cleanup” changes.

## Data and domain rules
- User isolation is mandatory. Every Prisma query must be scoped by `userId` (server actions use the authenticated user from `requireUser()`); RLS policies in the migrations are defense-in-depth, not the runtime mechanism.
- Completion rows are unique per habit/day; respect that model.
- Habit ordering uses `sort_order` and should be maintained consistently through reorder actions.
- Dates should use the existing local date helpers and ISO/date string conventions already used across the app.
- If you update a feature that affects analytics, verify the calendar, planner, and analytics views still fit the same assumptions.
- Analytics time worked supports bar/line toggle and month/week navigation; preserve mobile-friendly spacing when modifying charts.

## Agent workflow
When making changes, the agent should:
1. Read the relevant file(s) before patching.
2. Identify the exact root cause or required behavior.
3. Apply the smallest necessary fix.
4. Validate with the relevant project command, usually `npm run lint` for this repo.
5. Report what changed and what was verified.

## Safe change guidance
- Do not add placeholder code or fake data to production flows.
- Do not add test-only methods to production classes or files.
- Do not bypass auth or per-user scoping. Every Prisma query must filter by the authenticated `userId`; never rely on RLS alone at runtime.
- Do not rewrite the app architecture for convenience; preserve the repository’s patterns.
- If a feature touches DB schema, update migrations and account for user-scoped behavior.

## Typical target files by concern
- Habit/calendar logic: `apps/web/src/app/actions/habit.actions.ts`, `apps/web/src/stores/habit.store.ts`, `apps/web/src/app/calendar/_components/calendar-grid.tsx`
- Planner logic: `apps/web/src/app/planner/_components/*`, `apps/web/src/app/actions/planner.actions.ts`
- Milestones: `apps/web/src/app/habits/**`, `apps/web/src/app/actions/milestone.actions.ts`
- Analytics: `apps/web/src/app/analytics/**`
- Data access: `apps/web/src/lib/prisma.ts`, `apps/web/src/app/actions/*.ts`
- Shared types: `apps/web/src/lib/types.ts`
- Auth: `apps/web/src/proxy.ts`, `apps/web/src/app/api/auth/**`, `apps/web/src/lib/auth.ts`, `apps/web/src/lib/supabase/server.ts`

## Quality bar for AI agents
Before finalizing a task, confirm:
- The change fits the Next.js + NestJS + Prisma + Supabase Auth workspace architecture.
- The behavior matches the intended user-facing feature.
- Auth and per-user (`userId`) scoping remain intact.
- The patch is minimal and does not introduce dead code.
- Relevant validation has been run and the evidence is included in the final update.

## One important note for future agents
This project already contains feature documentation and design notes in `docs/` and migration history in `prisma/migrations/`. Read those when a change touches product behavior or a prior design decision. Do not assume the current code is the only source of truth. Note that the dated files under `docs/superpowers/` are historical records: where they conflict with the current code (for example, the Prisma migration design predates moving runtime queries to the Prisma Client), the code and `docs/all_features.md` take precedence.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
