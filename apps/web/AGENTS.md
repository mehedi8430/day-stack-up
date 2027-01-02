<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Non-Obvious Patterns

**Route groups:** `(auth)` = login/signup; `(home)` = protected with shared layout

**Server vs Client:**
- Default: Server Components → fetch via `serverApi`
- `'use client'` only for: interactivity, hooks, browser APIs
- Client → `browserApi` via TanStack Query

**State:**
- **Zustand** (`src/stores/`) — optimistic updates with rollback
- **TanStack Query** — non-optimistic mutations
- Browser notification preferences use `localStorage`; completion delivery is deduplicated by session and Pomodoro completed count.

**Auth:**
- Server: `createClient()` from `@/lib/supabase/server.ts`, `requireUser()` from `@/lib/auth.ts`
- Client: `createClient()` from `@/lib/supabase/browser.ts`
- `proxy.ts` protects `/`, `/calendar`, `/analytics`, `/settings`, `/habits*`

**Styling:** shadcn/ui from `src/components/ui/`, `dark:` variants, `sm:` (640px)

## Anti-Patterns
- ❌ Prisma Client in web app
- ❌ Server actions for mutations
- ❌ Bypassing `proxy.ts`
- ❌ Placeholder/fake data in production