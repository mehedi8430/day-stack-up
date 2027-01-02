# CLAUDE.md — apps/api

## Non-Obvious Patterns

**Module structure:** `src/features/<feature>/` with `.module.ts`, `.controller.ts`, `.service.ts`, `.mapper.ts`, `dto/`

**Controllers:**
- `StandardSchemaValidationPipe` + Zod schemas for body/params/query
- Response shape: `{ success: true, data }` or `{ success: false, error }`
- Private endpoints: `@UseGuards(SupabaseAuthGuard)` + `@CurrentUser()`

**Services:**
- **Every query filters by `userId: user.id`** — mandatory, not optional
- Wrap multi-step ops in `this.prisma.$transaction()`
- Map Prisma → API contracts in `.mapper.ts`

**Validation:**
- Shared primitives: `src/common/zod-schemas.ts`
- Module DTOs: `src/features/<feature>/dto/<action>-<entity>.dto.ts`
- Export inferred types: `export type X = z.infer<typeof xSchema>`

**ESM:** relative imports end in `.js`, `import.meta.dirname`, Vitest uses `vi.fn()`

**Database:**
- Migration-first: edit root `prisma/schema.prisma`, then `npm run db:migrate`
- Never run migrations from API workspace
- `PrismaService` is global via `DatabaseModule` — inject via constructor
- `prisma.config.ts` tolerates missing DB env vars for build-time generation

**Feature invariants:**
- Linked-habit sync runs in the same transaction as planner/focus task writes via `src/features/planner/task-habit-sync.ts`; task-sourced completions use `source: 'task'` and never overwrite/remove manual check-ins
- Habit lifecycle is archive/restore only (`archivedOn`); there is no `DELETE /habits/:id` route
- Settings service stores `work-goals` and `profile` JSON keys and validates profile-avatar bytes in `profile_avatars`; Pomodoro notification/sound preferences, prompt state, and notification history are browser-local, not API/database state
- Focus service returns `taskUpdates` for task `durationMinutes`/`status` changes so the web client mirrors linked-habit completion sync

**Health:** `GET /api/health` (liveness), `GET /api/health/database` (readiness, `SELECT 1`)

## Anti-Patterns
- ❌ `new PrismaClient()` — use injected `PrismaService`
- ❌ Skipping `userId` filter
- ❌ Relying on RLS for runtime isolation
- ❌ Direct service instantiation — use constructor injection
- ❌ Editing historical migrations