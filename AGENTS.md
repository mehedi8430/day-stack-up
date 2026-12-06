# AGENTS.md

## Project
npm workspaces monorepo: `apps/web` (Next.js 16, React 19) + `apps/api` (NestJS 12 ESM). Shared Prisma schema in `prisma/`. Supabase Auth (web) + token verification (API).

## Architecture (Non-Obvious)
- **Supabase = Auth only**; API owns all data access
- **Runtime user isolation**: every Prisma query filters by `userId` from `@CurrentUser()` — RLS is defense-in-depth only
- **Dual API clients**: `serverApi` (server components), `browserApi` (client mutations) — both forward Supabase token via `/backend` rewrite
- **No Prisma in web app** — all data access through API
- **Migration-first**: edit `prisma/schema.prisma`, then `npx prisma migrate dev`

## Core Product Behavior
- Habit completion: `habits` + `completions` (unique per habit/day) via Zustand store
- Weekly target (1–7) on `habits.weekly_target`; changes versioned effective-dated from current Sat–Fri week in `habit_schedules` — progress math replays history (`docs/analytics-progress.md`)
- Calendar: rows only when range overlaps habit creation date; done counters = sum of `(weekly_target / 7)` per eligible date, rounded
- Planner: per-date tasks in `daily_planner_tasks`; week strip = client-side grouping by date
- Notes on `habits` table, not completions
- Analytics: server-side aggregates; overview endpoint composes habit/planner/settings services

## Key Patterns

### API (NestJS)
- Module: `src/features/<feature>/` — `.module.ts`, `.controller.ts`, `.service.ts`, `.mapper.ts`, `dto/`
- Controllers: `StandardSchemaValidationPipe` + Zod; response `{ success: true, data }` / `{ success: false, error }`; `@UseGuards(SupabaseAuthGuard)` + `@CurrentUser()`
- Services: **every query filters by `userId`**; `$transaction()` for multi-step; map Prisma → contracts in `.mapper.ts`
- Validation: shared in `src/common/zod-schemas.ts`; module DTOs in `dto/` export `z.infer` types
- ESM: `.js` imports, `import.meta.dirname`, Vitest `vi.fn()`
- Health: `GET /api/health` (liveness), `GET /api/health/database` (readiness)

### Web (Next.js 16)
- Route groups: `(auth)` = login/signup; `(home)` = protected with shared layout
- Server Components default → `serverApi`; `'use client'` only for interactivity/hooks → `browserApi` + TanStack Query
- Zustand (`src/stores/`) = optimistic updates with rollback (habits, planner, focus)
- Auth: server `createClient()` from `@/lib/supabase/server.ts` + `requireUser()`; client `createClient()` from `@/lib/supabase/browser.ts`
- `proxy.ts` protects `/`, `/calendar`, `/analytics`, `/settings`, `/habits*`
- shadcn/ui from `src/components/ui/`, `dark:` variants, `sm:` (640px)

## Commands (from root)
`npm run dev` | `npm run dev:web` | `npm run dev:api` | `npm run build` | `npm run lint` | `npm run test` | `npm run test:e2e:api` | `npm run prisma:generate` | `npm run db:migrate` | `npm run db:deploy` | `npm run db:studio`

## Critical Rules
- ❌ No Prisma in web app
- ❌ No server actions for mutations
- ❌ No skipping `userId` filter in API queries
- ❌ No relying on RLS for runtime isolation
- ❌ No editing historical migrations
- ❌ No direct service instantiation — use constructor injection

## Workflow
1. Read relevant files before patching
2. Apply smallest necessary fix
3. Validate with `npm run lint`
4. Preserve architecture

## References
- `apps/api/AGENTS.md` — NestJS patterns
- `apps/web/AGENTS.md` — Next.js patterns
- `CONVENTIONS.md` — TypeScript, DB, Auth, Testing, Git conventions
- `docs/analytics-progress.md` — progress calculation
- `docs/all_features.md` — full feature spec