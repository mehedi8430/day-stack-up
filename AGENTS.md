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
- Habit completion: `habits` + `completions` (unique per habit/day) via Zustand store; `completions.source` is `manual` or `task`
- Weekly target (1–7) on `habits.weekly_target`; changes versioned effective-dated from current Sat–Fri week in `habit_schedules` — progress math replays history (`docs/analytics-progress.md`)
- Habit lifecycle: archive/restore only (`habits.archived_on` = Saturday starting hidden archive week; no permanent delete endpoint). Archived habits keep history and disappear from the archive week onward; restore appends them back to active order
- Calendar: rows only when range overlaps habit creation date; done counters = sum of `(weekly_target / 7)` per eligible date, rounded
- Planner: per-date tasks in `daily_planner_tasks` with optional `is_deep_work` and `habit_id`; week strip = client-side grouping by date
- Linked-habit auto-completion: marking a task done (status update or focus finish with `markTaskDone`) syncs `completions` inside the same server transaction via shared `task-habit-sync` (`source: 'task'`); manual completions are never overwritten/removed; un-done/unlink/move/delete clears task-sourced completion only when no other done linked task feeds that habit/date. Web mirrors this in `apps/web/src/lib/task-habit-sync.ts`
- Deep Work tasks: **Focus** starts/resumes the task session and opens the Pomodoro preset dialog (normal tasks stay count-up); Deep Work minutes and share of logged time appear in Analytics Time Worked
- Pomodoro completion alerts: when a focus phase transitions to a break with a higher completed count, the web client can show a browser desktop notification and play an optional two-tone chime; notification/sound preferences and prompt-seen state live in browser `localStorage`, browser permission is separate and user-initiated, delivery is deduplicated by session + completed count, and the API/database have no notification state
- Notes on `habits` table, not completions
- Settings: `user_settings` JSON keys `work-goals` and `profile` (name, IANA timezone); profile avatar bytes in `profile_avatars`; Pomodoro notification/sound preferences are browser-local (`localStorage`)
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
- Routes: `(auth)` group for login/signup (redirects authenticated users to `/`); root `/` shows the public landing page when signed out and the Home dashboard when signed in; authenticated app pages are top-level routes (`/calendar`, `/planner`, `/analytics`, `/settings`, `/habits`, `/content`)
- Server Components default → `serverApi`; `'use client'` only for interactivity/hooks → `browserApi` + TanStack Query
- Zustand (`src/stores/`) = optimistic updates with rollback (habits, planner, focus); planner task changes mirror linked-habit completion sync into the habit store (`lib/task-habit-sync.ts`)
- Auth: server `createClient()` from `@/lib/supabase/server.ts` + `requireUser()`; client `createClient()` from `@/lib/supabase/browser.ts`
- `proxy.ts` protects `/calendar`, `/analytics`, `/settings`, `/content*`, `/habits*`; `/planner` and pages/layouts also enforce server-side auth (e.g. redirect/`requireUser`)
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
- ❌ No permanent habit deletion — archive/restore only
- ❌ No client-only task-to-habit completion logic — server sync is authoritative and client sync mirrors it

## Workflow
1. Read relevant files before patching
2. Apply smallest necessary fix
3. Validate with `npm run lint`
4. Preserve architecture

## References
- `apps/api/AGENTS.md` — NestJS patterns and API feature invariants
- `apps/web/AGENTS.md` — Next.js patterns
- `CONVENTIONS.md` — TypeScript, DB, Auth, Testing, Git conventions
- `docs/analytics-progress.md` — progress calculation and settings
- `docs/focus-timer.md` — focus/Pomodoro behavior, API, and Deep Work Focus flow
- `docs/content-tracker-guide.md` — Content Tracker user guide
- `docs/all_features.md` — full feature spec