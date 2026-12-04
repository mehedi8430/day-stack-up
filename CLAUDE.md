# CLAUDE.md

This file provides guidance to AI agents (Claude Code, etc.) working with the DayStackUp repository.

## Project Overview

DayStackUp is a full-stack personal productivity system built as an npm workspaces monorepo:

- **apps/web** — Next.js 16 (App Router), React 19, TypeScript. UI with Supabase Auth, Tailwind CSS v4, shadcn/ui, Zustand, TanStack Query, Recharts, dnd-kit.
- **apps/api** — NestJS 12 (ESM), Zod, Swagger. Backend API with Prisma Client (`@prisma/client` + `@prisma/adapter-pg`) and PostgreSQL.
- **prisma/** — Shared Prisma schema (`schema.prisma`) and migration history (`migrations/`).
- **docs/** — Feature specifications and calculation documentation.

## Architecture

```
Browser/Server Components → Supabase Access Token → Next.js 16 (same-origin /backend rewrite)
                                                      ↓
                                              NestJS API (:3001)
                                                      ↓
                                              Prisma Client + @prisma/adapter-pg
                                                      ↓
                                              PostgreSQL (Supabase or local Docker)
```

**Key architectural decisions:**
1. **Supabase owns Auth only** — sessions, email/password, tokens
2. **NestJS API owns data access** — all Prisma queries, business logic, validation
3. **Runtime user isolation** — every Prisma query filters by authenticated `userId` (RLS as defense-in-depth)
4. **Dual API clients** — `serverApi` (server components) and `browserApi` (client mutations), both forward Supabase token
5. **No Prisma in web app** — data access exclusively through API

## Database Schema (prisma/schema.prisma)

**Core Models:**
- **Habit** — name, category, sortOrder, goal, notes, weeklyTarget (1-7), createdAt
- **Completion** — habitId, date, completed (unique per habit/day)
- **DailyPlannerTask** — title, date, startTime, durationMinutes, priority, status, position, notes
- **FocusSession** — taskId, status (running/paused/completed), timestamps, Pomodoro state
- **HabitTopic** (Milestones) — habitId, title, status, dates, details, resources, sortOrder
- **HabitSchedule** — effective-dated weekly target history (startsOn + weeklyTarget)
- **UserSetting** — JSON key-value per user
- **AuthUser** — maps to Supabase's `auth.users` (external table)

**Constraints:** CHECK constraints on status/priority/duration, partial unique indexes (one running session per user, one open session per task), RLS policies on all tables, composite indexes for query patterns.

## API Layer (apps/api)

**Module Structure:**
- `AuthModule` — Supabase token verification via `SupabaseAuthGuard` + `SupabaseAuthService`
- `DatabaseModule` (@Global) — single `PrismaService` using `@prisma/adapter-pg`
- Feature modules: Habits, Planner, Milestones, Settings, Focus, Analytics

**Auth Flow:**
1. Web app gets Supabase access token from session
2. API calls include `Authorization: Bearer <token>`
3. `SupabaseAuthGuard` extracts token, calls `SupabaseAuthService.verify()`
4. Verified user attached to request as `AuthenticatedUser { id, email }`
5. All private endpoints use `@UseGuards(SupabaseAuthGuard)` + `@CurrentUser()`

**Validation:** Zod schemas via `StandardSchemaValidationPipe` — shared primitives in `common/zod-schemas.ts`, module-specific DTOs in `features/*/dto/`

**Health Endpoints:**
- `GET /api/health` — liveness (no DB)
- `GET /api/health/database` — readiness (`SELECT 1`)

## Web Layer (apps/web)

**State Management:**
- **Zustand** (`apps/web/src/stores/`) — optimistic UI updates with rollback on error
  - `habit.store.ts` — habits + completions, instant toggle/add/delete/reorder
  - `focus.store.ts` — active session, Pomodoro state, task switching
  - `planner.store.ts` — planner tasks
- **TanStack Query** — server-state mutations

**API Client Architecture:**
```
createApiClient(options) → createApiRequest (shared transport/error handling)
    ├── browserApi: baseUrl="/backend", getToken from browser Supabase client
    └── serverApi: baseUrl="${API_BASE_URL}/api", getToken from server Supabase client
```

**Protected Routes:** `apps/web/src/proxy.ts` middleware redirects unauthenticated users from `/`, `/calendar`, `/analytics`, `/settings`, `/habits*`

## Development Commands

Run from project root:
- `npm install` — install dependencies
- `npm run dev` — generate Prisma Client and start local Next.js dev server (both web and API)
- `npm run dev:web` — start only Next.js (after `npm run prisma:generate`)
- `npm run dev:api` — start NestJS API in watch mode
- `npm run build` — generate Prisma Client and build both workspaces
- `npm start` — run production build
- `npm run lint` — lint both workspaces
- `npm run test` — run web calculation tests and NestJS unit tests
- `npm run test:e2e:api` — run API liveness, readiness, and auth-boundary tests (needs local Docker Postgres)
- `npm run prisma:generate` — generate Prisma Client
- `npm run db:migrate` — create/apply migration with `prisma migrate dev`
- `npm run db:deploy` — apply pending migrations
- `npm run db:status` — show migration status
- `npm run db:studio` — open Prisma Studio
- `npm run db:validate` — validate `prisma/schema.prisma`

## Key Files for AI Agents

| Concern | Files |
|---------|-------|
| Habit/calendar logic | `apps/api/src/features/habits/`, `apps/web/src/stores/habit.store.ts`, `apps/web/src/app/calendar/_components/calendar-grid.tsx` |
| Planner logic | `apps/api/src/features/planner/`, `apps/web/src/app/planner/_components/*`, `apps/web/src/stores/planner.store.ts` |
| Milestones | `apps/api/src/features/milestones/`, `apps/web/src/app/habits/**` |
| Settings | `apps/api/src/features/settings/`, `apps/web/src/app/settings/**` |
| Focus timer | `apps/api/src/features/focus/`, `apps/web/src/stores/focus.store.ts`, `apps/web/src/components/global-focus-timer.tsx` |
| Analytics | `apps/api/src/features/analytics/`, `apps/web/src/app/analytics/**` |
| Data access | `apps/api/src/database/prisma.service.ts`, `apps/api/src/features/**`, `apps/web/src/lib/api/` |
| Shared types | `apps/web/src/lib/types.ts`, `apps/web/src/lib/api/contracts.ts`, `apps/api/src/common/` |
| Auth | `apps/api/src/auth/`, `apps/web/src/proxy.ts`, `apps/web/src/app/api/auth/**`, `apps/web/src/lib/auth.ts`, `apps/web/src/lib/supabase/server.ts` |

## Coding Conventions

- Prefer TypeScript types already defined in `apps/web/src/lib/types.ts`, `apps/web/src/lib/api/contracts.ts`, and `apps/api/src/common/`
- Keep components small and focused; route-specific UI stays near the relevant page folder
- Use existing shadcn/ui patterns instead of inventing new UI primitives
- Keep Tailwind class names consistent with project styling conventions
- Avoid broad refactors unless directly related to the task
- Prefer minimal, local edits over "cleanup" changes

## Data and Domain Rules

- **User isolation is mandatory** — every Prisma query in the API must filter by authenticated `userId` from `@CurrentUser()`; RLS policies are defense-in-depth, not the runtime mechanism
- Completion rows are unique per habit/day; respect that model
- Habit ordering uses `sort_order` and should be maintained consistently through reorder endpoints
- Dates use existing local date helpers and ISO/date string conventions
- Analytics time worked supports bar/line toggle and month/week navigation; preserve mobile-friendly spacing when modifying charts

## Important Notes for AI Agents

1. **Read relevant files before patching** — understand the exact root cause or required behavior
2. **Apply smallest necessary fix** — validate with `npm run lint`
3. **Preserve architecture** — do not reintroduce web server actions or a web Prisma client
4. **Migration-first** — schema changes require editing `prisma/schema.prisma` and creating a migration with `npx prisma migrate dev`
5. **Per-user scoping** — never bypass auth or per-user scoping; every Prisma query must filter by `userId`
6. **Documentation** — this project contains feature documentation in `docs/` and migration history in `prisma/migrations/`; read those when a change touches product behavior

## AGENTS.md Files

This project has detailed AGENTS.md files in:
- Root: `/home/mehedihasan/mehedi/portfolio-projects/day-stack-up/AGENTS.md` (this file's primary context)
- `apps/api/AGENTS.md` — NestJS-specific guidance
- `apps/web/AGENTS.md` — Next.js-specific guidance

Refer to these for framework-specific patterns and conventions.