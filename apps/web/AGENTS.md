<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Non-Obvious Patterns

**Routes:** `(auth)` group = login/signup (redirects authenticated users to `/`); `(home)` holds shared loading/error boundaries; `/` serves the landing page to signed-out visitors and Home dashboard to signed-in users; app pages are top-level routes (`/calendar`, `/planner`, `/analytics`, `/settings`, `/habits`, `/content`).

**Server vs Client:**
- Default: Server Components → fetch via `serverApi`
- `'use client'` only for: interactivity, hooks, browser APIs
- Client → `browserApi` via TanStack Query

**State:**
- **Zustand** (`src/stores/`) — optimistic updates with rollback (habits, planner, focus)
- Planner task mutations mirror server linked-habit completion sync into the habit store via `src/lib/task-habit-sync.ts`
- **TanStack Query** — non-optimistic mutations
- Browser Pomodoro notification and sound preferences live in `localStorage`; browser permission is separate and never auto-requested. A one-time permission dialog mounts with the authenticated global focus timer, and completion delivery is deduplicated by session and Pomodoro completed count.

**Deep Work tasks:** Task `Focus` starts/resumes the session and opens the Pomodoro preset dialog when `isDeepWork` is true; normal tasks start count-up. Switching confirmation preserves whether to open the dialog.

**Auth:**
- Server: `createClient()` from `@/lib/supabase/server.ts`, `requireUser()` from `@/lib/auth.ts`
- Client: `createClient()` from `@/lib/supabase/browser.ts`
- `proxy.ts` protects `/calendar`, `/analytics`, `/settings`, `/content*`, `/habits*`; `/planner` and pages/layouts also enforce server-side auth (redirect/`requireUser`)

**Styling:** shadcn/ui from `src/components/ui/`, `dark:` variants, `sm:` (640px)

## Anti-Patterns
- ❌ Prisma Client in web app
- ❌ Server actions for mutations
- ❌ Bypassing route auth (`proxy.ts` or server-side checks)
- ❌ Permanent habit deletion UI/flow — archive/restore only
- ❌ Duplicating linked-habit completion rules instead of reusing `src/lib/task-habit-sync.ts`
- ❌ Requesting browser notification permission without a user action
- ❌ Storing Pomodoro notification preferences, prompt state, or notification history in API/database state
- ❌ Placeholder/fake data in production