# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

DayStackUp is an npm workspaces monorepo:
- **apps/web** — Next.js 16 (App Router), React 19, TypeScript. Supabase Auth, Tailwind CSS v4, shadcn/ui, Zustand, TanStack Query, Recharts, dnd-kit.
- **apps/api** — NestJS 12 (ESM), Zod, Swagger. Prisma Client (`@prisma/client` + `@prisma/adapter-pg`) with PostgreSQL.
- **prisma/** — Shared schema (`schema.prisma`) and migrations (`migrations/`).
- **docs/** — Feature specs and calculation docs.

## Architecture

```
Browser/Server Components → Supabase Access Token → Next.js 16 (/backend rewrite)
                                                      ↓
                                              NestJS API (:3001)
                                                      ↓
                                              Prisma Client + @prisma/adapter-pg
                                                      ↓
                                              PostgreSQL (Supabase or local Docker)
```

**Non-obvious architectural decisions:**
1. **Supabase owns Auth only** — sessions, email/password, tokens
2. **NestJS API owns all data access** — Prisma queries, business logic, validation
3. **Runtime user isolation** — every Prisma query filters by authenticated `userId` (RLS is defense-in-depth only)
4. **Dual API clients** — `serverApi` (server components) and `browserApi` (client mutations), both forward Supabase token
5. **No Prisma in web app** — all data access through API

## Development Commands (from root)

- `npm run dev` — generate Prisma Client + start web & API
- `npm run dev:web` / `npm run dev:api` — start individually
- `npm run build` — generate client + build both workspaces
- `npm run lint` — lint both workspaces
- `npm run test` — web calc tests + NestJS unit tests
- `npm run test:e2e:api` — API liveness/readiness/auth tests (needs Docker Postgres)
- `npm run prisma:generate` / `db:migrate` / `db:deploy` / `db:studio` / `db:validate`

## Key Files for Navigation

| Concern | Files |
|---------|-------|
| Habits/calendar | `apps/api/src/features/habits/`, `apps/web/src/stores/habit.store.ts`, `apps/web/src/app/calendar/_components/calendar-grid.tsx` |
| Planner | `apps/api/src/features/planner/`, `apps/api/src/features/planner/task-habit-sync.ts`, `apps/web/src/app/planner/_components/*`, `apps/web/src/stores/planner.store.ts`, `apps/web/src/lib/task-habit-sync.ts` |
| Milestones | `apps/api/src/features/milestones/`, `apps/web/src/app/habits/**` |
| Settings | `apps/api/src/features/settings/`, `apps/web/src/app/settings/**`, `apps/web/src/lib/settings.ts` |
| Focus timer | `apps/api/src/features/focus/`, `apps/web/src/stores/focus.store.ts`, `apps/web/src/components/global-focus-timer.tsx` |
| Focus notifications | `apps/web/src/lib/notifications.ts`, `apps/web/src/components/notification-permission-prompt.tsx`, `apps/web/src/app/settings/_components/notification-settings.tsx` |
| Analytics | `apps/api/src/features/analytics/`, `apps/web/src/app/analytics/**` |
| Data access | `apps/api/src/database/prisma.service.ts`, `apps/api/src/features/**`, `apps/web/src/lib/api/` |
| Shared types | `apps/web/src/lib/types.ts`, `apps/web/src/lib/api/contracts.ts`, `apps/api/src/common/` |
| Auth | `apps/api/src/auth/`, `apps/web/src/proxy.ts`, `apps/web/src/app/api/auth/**`, `apps/web/src/lib/auth.ts`, `apps/web/src/lib/supabase/server.ts` |

## Detailed References

Consult for patterns:
- **Root AGENTS.md** — architecture, commands, conventions, data rules, agent workflow
- **apps/api/AGENTS.md** — NestJS patterns, ESM, validation, module structure
- **apps/web/AGENTS.md** — Next.js 16 App Router conventions
- **CONVENTIONS.md** — TypeScript, NestJS, Next.js, DB, Auth, Testing, Git conventions

## Critical Rules (Not Obvious from Code)

- **User isolation is mandatory** — every Prisma query in API must filter by `userId` from `@CurrentUser()`; RLS is defense-in-depth only
- **Migration-first** — schema changes: edit `prisma/schema.prisma`, then `npx prisma migrate dev`
- **No Prisma in web app** — never add `@prisma/client` to web workspace
- **No server actions for mutations** — use `browserApi` + TanStack Query
- **Completion rows unique per habit/day** — respect this constraint; `source` is `manual` or `task`
- **Habit ordering via `sort_order`** — maintain through reorder endpoints
- **Habit archive/restore only** — no permanent delete; `archived_on` hides from its Saturday archive week onward while preserving history
- **Linked-habit auto-completion** — task writes that become/stay done sync `completions` in the same transaction (`source: 'task'`); manual completions are never overwritten or removed by task sync; mirror rules in `apps/web/src/lib/task-habit-sync.ts`
- **Effective-dated schedules** — habit weekly target changes apply from current Saturday–Friday week
- **Single focus session per user** — enforced by partial unique index
- **Deep Work Focus** — Deep Work tasks open the Pomodoro preset dialog from Focus; normal tasks start count-up; Deep Work minutes/share appear in Analytics Time Worked
- **Pomodoro completion alerts** — completed focus phases can show a desktop notification and play an optional two-tone chime; preferences and prompt state use `localStorage`, browser permission is separate and only requested from a user action, delivery is deduplicated by session and completed count, and no notification state is stored in the API or database

## Workflow

1. Read relevant files before patching
2. Apply smallest necessary fix
3. Validate with `npm run lint`
4. Preserve architecture — no web Prisma client, no server actions