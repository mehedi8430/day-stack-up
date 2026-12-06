# CLAUDE.md — apps/web

## Non-Obvious Patterns

**App Router groups:** `(auth)` for login/signup, `(home)` for protected routes with shared layout

**Server vs Client:**
- Default: Server Components → fetch via `serverApi`
- `'use client'` only for: interactivity, hooks, browser APIs
- Client components → `browserApi` via TanStack Query

**API Clients:**
```typescript
// Server Component
import { createServerApi } from '@/lib/api/server';
const api = createServerApi();

// Client Component
import { useApi } from '@/lib/api/browser';
const { api } = useApi();
```

**State:**
- **Zustand** (`src/stores/`) — optimistic updates with rollback (habits, planner, focus)
- **TanStack Query** — non-optimistic mutations (forms, one-offs)

**Auth:**
- Server: `createClient()` from `@/lib/supabase/server.ts`, `requireUser()` from `@/lib/auth.ts`
- Client: `createClient()` from `@/lib/supabase/browser.ts`
- `proxy.ts` middleware protects `/`, `/calendar`, `/analytics`, `/settings`, `/habits*`

**Styling:** shadcn/ui from `src/components/ui/`, `dark:` variants, `sm:` (640px) breakpoint

## Anti-Patterns
- ❌ Prisma Client in web app — all data access through API
- ❌ Server actions for mutations — use `browserApi` + TanStack Query
- ❌ Bypassing `proxy.ts` protection
- ❌ Placeholder/fake data in production flows