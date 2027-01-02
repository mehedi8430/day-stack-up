# AGENTS.md — apps/api

## Non-Obvious Patterns

**Module structure:** `src/features/<feature>/` — `.module.ts`, `.controller.ts`, `.service.ts`, `.mapper.ts`, `dto/`

**Controllers:**
- `StandardSchemaValidationPipe` + Zod schemas
- Response: `{ success: true, data }` / `{ success: false, error }`
- Private: `@UseGuards(SupabaseAuthGuard)` + `@CurrentUser()`

**Services:**
- **Every query filters by `userId: user.id`** — mandatory
- `$transaction()` for multi-step ops
- Map Prisma → contracts in `.mapper.ts`

**Validation:**
- Shared: `src/common/zod-schemas.ts`
- Module DTOs: `dto/<action>-<entity>.dto.ts` → export `z.infer` types

**ESM:** `.js` imports, `import.meta.dirname`, Vitest `vi.fn()`

**Database:**
- Migration-first: edit root `prisma/schema.prisma`, `npm run db:migrate`
- Never run migrations from API workspace
- `PrismaService` global via `DatabaseModule` — inject via constructor
- `prisma.config.ts` tolerates missing DB env vars for build-time generation

**Feature invariants:**
- Linked-habit sync runs in the same transaction as planner/focus task writes via `src/features/planner/task-habit-sync.ts`; task-sourced completions use `source: 'task'` and never overwrite/remove manual check-ins
- Habit lifecycle is archive/restore only (`archivedOn`); there is no `DELETE /habits/:id` route
- Settings service stores `work-goals` and `profile` JSON keys and validates profile-avatar bytes in `profile_avatars`; Pomodoro notification/sound preferences, prompt state, and notification history are browser-local, not API/database state
- Focus service returns `taskUpdates` for task `durationMinutes`/`status` changes so the web client mirrors linked-habit completion sync

**Health:** `GET /api/health` (liveness), `GET /api/health/database` (readiness)

## Anti-Patterns
- ❌ `new PrismaClient()` — use injected `PrismaService`
- ❌ Skipping `userId` filter
- ❌ Relying on RLS for runtime isolation
- ❌ Direct service instantiation — use constructor injection
- ❌ Editing historical migrations

## NestJS Version Notes
- NestJS 12 ESM — check `https://docs.nestjs.com/llms.txt` for current docs
- Validation: `StandardSchemaValidationPipe` + Zod (no class-validator needed)
- First-party packages exist for most integrations — check before adding deps