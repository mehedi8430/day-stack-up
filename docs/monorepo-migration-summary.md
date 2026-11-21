# Backend Separation: Prompts 0–2

## Prompt 0 — Existing-project audit

The audit found that DayStackUp's Next.js app already contains the production
features and data layer: Supabase Auth, Prisma-backed Postgres access, and
user-scoped server actions. Those features depend on preserving authenticated
user checks and explicit `userId` filters in database queries.

The recommended migration approach was incremental: keep Next.js responsible
for the existing UI and business logic while introducing a separate NestJS API
as a foundation for future backend migration. The audit was read-only; it did
not change code or the production database.

## Prompt 1 — Monorepo setup

- Organized the project as npm workspaces: `apps/web` contains the existing
  Next.js app, and `apps/api` contains a NestJS service created with the
  official NestJS CLI.
- Added `GET /api/health` and a Next.js `/architecture-demo` page that calls
  the endpoint.
- Updated root scripts and Docker Compose for the separate web and API
  workspaces while retaining the PostgreSQL service and persistent volume.
- Updated `.env.example` and project documentation without overwriting real
  environment files.

The existing frontend features, authentication, and server actions remain in
the web app; business logic was not migrated to NestJS. No Prisma migrations
were run and no production database was modified.

## Prompt 2 — Integrate Prisma and PostgreSQL

- Added `@nestjs/config`, `@prisma/client`, and `@prisma/adapter-pg` to the API
  workspace and aligned the root Prisma CLI with the generated client version.
- Added a global `DatabaseModule` that owns one `PrismaService` for the API
  process. It connects with the Prisma 7 PostgreSQL adapter, reads
  `DATABASE_URL` or `SUPABASE_DATABASE_URL`, and fails startup clearly when
  neither is configured.
- Loaded the repository `.env` through `@nestjs/config` so the API and web app
  use the same datasource configuration.
- Added `GET /api/health/database`, a read-only readiness check that runs
  `SELECT 1` and returns 503 with a generic body when PostgreSQL is
  unreachable. The existing `GET /api/health` liveness response is unchanged.
- Wired the API Docker service to the Compose `db` host and made the image
  generate the Prisma Client during the build.
- Updated the API e2e suite to cover the liveness and readiness endpoints, and
  refreshed the README, API README, feature notes, and agent instructions.

The integration reused the existing schema and migration history. It did not
create, reset, or delete the database, run a migration, or change existing
data, relationships, or constraints. Database checks were read-only.
