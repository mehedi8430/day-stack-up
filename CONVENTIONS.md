# CONVENTIONS.md

Coding conventions and patterns for the DayStackUp repository. This supplements CLAUDE.md and the AGENTS.md files.

---

## TypeScript Conventions

### Imports
- Use `.js` extension for relative imports in ESM (NestJS API)
- Use `import.meta.dirname` instead of `__dirname`
- Group imports: external packages first, then internal (`@/` aliases), then relative

```typescript
// External
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

// Internal (alias)
import { PrismaService } from '../../database/prisma.service.js';
import type { AuthenticatedUser } from '../../auth/auth.types.js';

// Relative
import { mapHabit } from './habits.mapper.js';
```

### Types
- Prefer `type` over `interface` for unions, intersections, and mapped types
- Use `type` for DTO inference: `type AddHabitDto = z.infer<typeof addHabitSchema>`
- Export types from a central location when shared across modules
- Use `type { ... }` for type-only imports/exports

### Naming
- **Files**: kebab-case (`habits.service.ts`, `add-habit.dto.ts`)
- **Classes/Interfaces**: PascalCase (`HabitsService`, `AddHabitDto`)
- **Functions/Variables**: camelCase (`getInitialData`, `weeklyTarget`)
- **Constants**: SCREAMING_SNAKE_CASE (`WEEKLY_TARGET_ERROR`)
- **Database columns**: snake_case in Prisma `@map()` (`weekly_target`, `sort_order`)

---

## NestJS API Conventions

### Module Structure
```
src/features/<feature>/
├── <feature>.module.ts
├── <feature>.controller.ts
├── <feature>.service.ts
├── <feature>.mapper.ts       # Domain ↔ API mapping
├── dto/
│   ├── <action>-<entity>.dto.ts
│   └── index.ts              # Barrel export
└── <feature>.service.spec.ts
```

### Dependency Injection
- **Never** instantiate services directly — always use constructor injection
- Infrastructure modules (`DatabaseModule`) marked `@Global()` and imported once in `AppModule`
- Feature modules import only what they need

### Controllers
- Use `StandardSchemaValidationPipe` with Zod schemas for body/params/query
- Return consistent shapes: `{ success: true, data }` or `{ success: false, error }`
- Guard private endpoints with `@UseGuards(SupabaseAuthGuard)`
- Use `@CurrentUser()` decorator for authenticated user

```typescript
@Post()
@UseGuards(SupabaseAuthGuard)
async addHabit(
  @CurrentUser() user: AuthenticatedUser,
  @Body({ schema: addHabitSchema }) input: AddHabitDto,
): Promise<HabitCreateResult> { ... }
```

### Services
- Wrap multi-step operations in `this.prisma.$transaction()`
- Filter every query by `userId: user.id`
- Throw `NotFoundException` / `BadRequestException` for client errors
- Map Prisma models to API contracts in mapper functions

### Validation
- Shared primitives in `src/common/zod-schemas.ts`
- Module-specific schemas in `dto/` alongside the feature
- Export inferred DTO types: `export type AddHabitDto = z.infer<typeof addHabitSchema>`

---

## Next.js Web Conventions

### File Structure (App Router)
```
src/app/
├── (auth)/              # Auth group (login, signup)
│   ├── layout.tsx       # Redirects authenticated users to /
│   ├── login/page.tsx
│   └── signup/page.tsx
├── (home)/              # Shared loading/error boundaries for app routes
├── page.tsx             # Public landing when signed out; Home dashboard when signed in
├── calendar/page.tsx
├── planner/page.tsx
├── analytics/page.tsx
├── settings/page.tsx
├── habits/
│   ├── page.tsx
│   └── [habitId]/milestones/page.tsx
├── content/             # Content tracker routes + authenticated layout
├── _components/         # Shared page components
├── api/                 # Server-only API routes (auth callbacks, avatar proxy)
└── layout.tsx           # Root layout (providers, theme, header, global focus timer)
```

### Server vs Client Components
- **Default to Server Components** — fetch data via `serverApi`
- **Use `'use client'`** only when needed: interactivity, hooks, browser APIs
- Client components use `browserApi` via TanStack Query mutations

### API Client Usage
```typescript
// Server Component
import { serverApi } from '@/lib/api/server';
const data = await serverApi.habits.getInitialData();

// Client Component
import { browserApi } from '@/lib/api/browser';
await browserApi.planner.updateTask(id, updates);
```

### State Management
- **Zustand** (`src/stores/`) — optimistic UI updates with rollback
  - Store actions return `Promise<SuccessResult>` and handle rollback internally
  - Subscribe to store in components via selector hooks
- **TanStack Query** — server mutations that don't need optimistic updates
  - Use for one-off mutations, form submissions

### Styling (Tailwind CSS v4 + shadcn/ui)
- Use existing shadcn/ui components from `src/components/ui/`
- Extend with Tailwind classes; avoid arbitrary values when design tokens exist
- Dark mode: use `dark:` variants, theme persisted in localStorage
- Responsive: `sm:` breakpoint (640px) for desktop enhancements

---

## Database (Prisma) Conventions

### Schema
- Use `@@map()` and `@map()` for snake_case database names
- `@@schema("public")` on all models
- `@@index()` for query patterns; `@@unique()` for business keys
- Foreign keys to `auth.users` use `onDelete: Cascade`

### Migrations
- **Migration-first**: edit `schema.prisma`, then `npx prisma migrate dev`
- Migration names: `YYYYMMDDHHMMSS_descriptive_name`
- Hand-write CHECK constraints, RLS policies, partial indexes in migration SQL
- Never edit historical migrations casually
- `prisma.config.ts` must tolerate missing DB env vars for build-time client generation

### Queries
- **Every query filters by `userId`** — this is the runtime isolation mechanism
- Use `select` to fetch only needed fields
- Batch related queries with `Promise.all()`
- Use `$transaction` for multi-table writes

---

## Auth Patterns

### Web App (Supabase)
- `createClient()` from `@/lib/supabase/server.ts` (Server Components)
- `createClient()` from `@/lib/supabase/browser.ts` (Client Components)
- `requireUser()` from `@/lib/auth.ts` for server-side auth checks
- `proxy.ts` middleware protects routes: `/calendar`, `/analytics`, `/settings`, `/content*`, `/habits*`; `/planner` and pages/layouts also enforce server-side auth, while `/` serves the landing page to signed-out visitors and the Home dashboard to signed-in users

### API (NestJS)
- `SupabaseAuthGuard` on all private endpoints
- `SupabaseAuthService.verify(token)` returns `AuthenticatedUser { id, email }`
- `@CurrentUser()` decorator extracts user from request
- `LOCAL_AUTH_BOOTSTRAP=1` only for local Docker (writes to `auth.users` stub)

---

## Testing Conventions

### API (Vitest)
- Unit tests: `*.service.spec.ts` alongside service
- Mock `PrismaService` with `vi.fn()` (not `jest.fn()`)
- E2E tests: `test/e2e/` — liveness, readiness, auth boundaries

### Web
- Node script tests in `apps/web/scripts/*.test.mjs` for progress/analytics, planner store/API sync, focus timer, Deep Work flow, and Pomodoro notifications
- Component tests for critical UI flows (optional)

---

## Git & Commits

### Branches
- `dev` — main development branch
- Feature branches from `dev`
- PRs target `dev`

### Commit Messages
- Conventional commits: `feat:`, `fix:`, `refactor:`, `chore:`, `docs:`
- End with attribution:
  ```
  Co-Authored-By: Claude Code <noreply@anthropic.com>
  ```

### PR Descriptions
- End with:
  ```
  🤖 Generated with [Claude Code](https://claude.com/claude-code)
  ```

---

## Environment Variables

| Variable | Purpose | Required |
|----------|---------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Web |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key | Web |
| `DATABASE_URL` | Prisma DB URL (local Docker) | API |
| `SUPABASE_DATABASE_URL` | Supabase DB URL (fallback) | API |
| `API_BASE_URL` | NestJS origin (e.g., `http://localhost:3001`) | Web |
| `LOCAL_AUTH_BOOTSTRAP` | `1` for local Docker only | API (local) |
| `API_PORT` | API listen port (default 3001) | API |

---

## Key Patterns to Preserve

1. **Optimistic updates** — Zustand store updates UI instantly, rolls back on API error
2. **Effective-dated schedules** — Habit weekly target changes apply from current Saturday–Friday week
3. **Single focus session** — Partial unique index enforces one running session per user
4. **Heartbeat persistence** — Focus timer folds completed minutes every 60s
5. **Target-aware calculations** — Progress honors creation dates and schedule history
6. **Same-origin API** — Browser calls `/backend/*` rewrite, no CORS needed
7. **Browser notifications** — Pomodoro completion preferences and prompt-seen state use `localStorage`; browser permission is separate and only requested from a user action; completion delivery is deduplicated by session and completed focus count, with no API or database state
8. **Linked-habit sync** — Marking a task done updates the linked habit's completion for the task date inside the task-write transaction (`source: 'task'`); manual completions are authoritative, and the web store mirrors the same rules for immediate UI feedback
9. **Habit archive/restore** — Archive hides a habit from its archive week onward while keeping history; restore appends it back. There is no permanent habit delete flow
10. **Deep Work Focus** — A Deep Work task's Focus action starts/resumes its session and opens the Pomodoro preset dialog; normal tasks start in count-up mode

---

## Anti-Patterns to Avoid

- ❌ Direct Prisma Client in web app
- ❌ Server actions for mutations
- ❌ Skipping `userId` filter in API queries
- ❌ Relying on RLS alone for runtime isolation
- ❌ Editing historical migration files
- ❌ Broad refactors unrelated to the task
- ❌ Adding placeholder/fake data to production flows
- ❌ Bypassing auth guards or per-user scoping