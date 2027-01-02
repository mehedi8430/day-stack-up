# CLAUDE.md — apps/web

## Non-Obvious Patterns

**App Router routes:** `(auth)` group for login/signup (redirects authenticated users to `/`), `(home)` for shared loading/error boundaries, root `/` for public landing / signed-in Home dashboard, and top-level pages for `/calendar`, `/planner`, `/analytics`, `/settings`, `/habits`, and `/content`.

**Server vs Client:**
- Default: Server Components → fetch via `serverApi`
- `'use client'` only for: interactivity, hooks, browser APIs
- Client components → `browserApi` via TanStack Query

**API Clients:**
```typescript
// Server Component
import { serverApi } from '@/lib/api/server';
const data = await serverApi.habits.getInitialData();

// Client Component
import { browserApi } from '@/lib/api/browser';
await browserApi.planner.updateTask(id, updates);
```

**State:**
- **Zustand** (`src/stores/`) — optimistic updates with rollback (habits, planner, focus)
- Planner task changes mirror server linked-habit sync into the habit store (`src/lib/task-habit-sync.ts`)
- **TanStack Query** — non-optimistic mutations (forms, one-offs)
- Browser Pomodoro notification/sound preferences live in `localStorage`; browser permission is separate and browser-owned. A one-time permission dialog mounts with the authenticated global focus timer, and completion delivery is deduplicated by session and completed count (`src/lib/notifications.ts`, `src/components/notification-permission-prompt.tsx`).

**Deep Work tasks:** Task `Focus` starts/resumes the session and opens the Pomodoro preset dialog for Deep Work tasks; normal tasks stay count-up. Switch confirmation preserves whether the Pomodoro dialog should open.

**Auth:**
- Server: `createClient()` from `@/lib/supabase/server.ts`, `requireUser()` from `@/lib/auth.ts`
- Client: `createClient()` from `@/lib/supabase/browser.ts`
- `proxy.ts` middleware protects `/calendar`, `/analytics`, `/settings`, `/content*`, `/habits*`; `/planner` and pages/layouts also enforce server-side auth (`redirect`/`requireUser`)

**Styling:** shadcn/ui from `src/components/ui/`, `dark:` variants, `sm:` (640px) breakpoint

## Anti-Patterns
- ❌ Prisma Client in web app — all data access through API
- ❌ Server actions for mutations — use `browserApi` + TanStack Query
- ❌ Bypassing route auth (`proxy.ts` or server-side checks)
- ❌ Permanent habit deletion — archive/restore only
- ❌ Duplicating linked-habit logic instead of using `src/lib/task-habit-sync.ts`
- ❌ Requesting browser notification permission without a user action
- ❌ Storing Pomodoro notification preferences, prompt state, or notification history in the API or database
- ❌ Placeholder/fake data in production flows