# NestJS Prisma 7 Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the NestJS API to the existing Prisma 7 / PostgreSQL database and expose a safe, read-only database readiness check without touching schema, migrations, or data.

**Architecture:** A global `DatabaseModule` owns one `PrismaService` (a `PrismaClient` subclass using `PrismaPg`) for the process lifetime and exposes a `DatabaseHealthService`. `ConfigModule` loads the root `.env` so the API shares the same datasource configuration as the web app. A new `GET /api/health/database` endpoint runs `SELECT 1` and returns 503 with a generic body when the database is unreachable; the existing `GET /api/health` liveness contract is unchanged.

**Tech Stack:** NestJS 12 (ESM), Prisma 7 (`@prisma/client`, `@prisma/adapter-pg`), PostgreSQL 16, Vitest, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-11-21-nestjs-backend-migration.md`

## Global Constraints

- Never reset, recreate, or delete the database or its migrations.
- Do not run production migrations without explicit approval.
- Supabase Auth remains the only authentication provider.
- Every data query must be scoped to the authenticated `userId`.
- Preserve all existing tables, relationships, constraints, migration history, and data.
- Do not remove web-app Prisma or server-action dependencies in this plan.
- NestJS is ESM: relative imports end in `.js`; tests use Vitest (`vi.fn()`).
- Read `apps/api/AGENTS.md` and the linked NestJS docs before changing Nest APIs.

## Review Focus

- A missing or blank `DATABASE_URL` must fail startup with a clear error, never silently use a default or the wrong database.
- A reachable API but unreachable database must return 503 from the readiness endpoint with a generic body and no connection details; `/api/health` must stay 200.
- The process must create one Prisma client and disconnect it on shutdown so connections do not leak or hang the process.
- The existing `GET /api/health` response `{ status: "ok" }` must not change.
- The Docker API service must connect through the Compose `db` hostname, not `localhost`.

---

### Task 1: Prisma service and global database module

**Files:**
- Modify: `apps/api/package.json` (add `@nestjs/config`, `@prisma/client`, `@prisma/adapter-pg`)
- Create: `apps/api/src/database/prisma.service.ts`
- Create: `apps/api/src/database/database.module.ts`
- Test: `apps/api/src/database/prisma.service.spec.ts`

**Interfaces:**
- Consumes: `ConfigService.get<string>("DATABASE_URL" | "SUPABASE_DATABASE_URL")`
- Produces:
  - `class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy`
  - `PrismaService.onModuleInit(): Promise<void>` calls `$connect()`
  - `PrismaService.onModuleDestroy(): Promise<void>` calls `$disconnect()`
  - `class DatabaseModule` (global) exports `PrismaService`

- [ ] **Step 1: Install the API dependencies**

Run: `npm install @nestjs/config @prisma/client@^7.10.0 @prisma/adapter-pg@^7.10.0 --workspace @daystackup/api`
Expected: `apps/api/package.json` lists all three dependencies and `package-lock.json` updates.

- [ ] **Step 2: Write the failing Prisma service tests**

Create `apps/api/src/database/prisma.service.spec.ts` with tests that:
- construct `PrismaService` with a mock `ConfigService` returning `{ DATABASE_URL: "postgresql://user:pass@localhost:5432/daystackup" }`
- spy on `$connect`, call `onModuleInit()`, and assert it resolved and `$connect` was called once
- spy on `$disconnect`, call `onModuleDestroy()`, and assert it resolved and `$disconnect` was called once
- expect `new PrismaService` with a config returning no URL to throw `DATABASE_URL or SUPABASE_DATABASE_URL must be set`
- construct with only `SUPABASE_DATABASE_URL` and assert it does not throw

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm run test --workspace @daystackup/api -- prisma.service.spec.ts`
Expected: FAIL because `./prisma.service.js` does not exist.

- [ ] **Step 4: Implement `PrismaService` and `DatabaseModule`**

`PrismaService` derives the connection string from `ConfigService`, throws the exact error above when both variables are absent, passes `new PrismaPg({ connectionString })` to `super()`, connects in `onModuleInit`, and disconnects in `onModuleDestroy`.

`DatabaseModule` is decorated `@Global()`, declares `PrismaService` as a provider, and exports it.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm run test --workspace @daystackup/api -- prisma.service.spec.ts`
Expected: PASS with 4 tests.

- [ ] **Step 6: Commit**

```bash
git add apps/api/package.json package-lock.json apps/api/src/database/prisma.service.ts apps/api/src/database/database.module.ts apps/api/src/database/prisma.service.spec.ts
git commit -m "feat(api): add Prisma service with PostgreSQL adapter"
```

---

### Task 2: Read-only database readiness check

**Files:**
- Create: `apps/api/src/database/database-health.service.ts`
- Create: `apps/api/src/database/database-health.service.spec.ts`
- Create: `apps/api/src/database/database.controller.ts`
- Create: `apps/api/src/database/database.controller.spec.ts`
- Modify: `apps/api/src/database/database.module.ts`

**Interfaces:**
- Consumes: `PrismaService.$queryRaw`
- Produces:
  - `DatabaseHealthService.check(): Promise<{ status: "ok"; database: "up" }>`
  - `DatabaseController.checkDatabase(): Promise<{ status: "ok"; database: "up" }>` mapped to `GET /api/health/database`
  - Failure response: `503` with body `{ status: "error", database: "down" }`

- [ ] **Step 1: Write the failing health service test**

Create `apps/api/src/database/database-health.service.spec.ts`:
- mock `PrismaService.$queryRaw` as `vi.fn().mockResolvedValue([{ one: 1 }])`
- assert `check()` resolves to `{ status: "ok", database: "up" }`
- assert the mocked query was called once

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test --workspace @daystackup/api -- database-health.service.spec.ts`
Expected: FAIL because `./database-health.service.js` does not exist.

- [ ] **Step 3: Implement `DatabaseHealthService`**

`check()` executes the tagged query `` this.prisma.$queryRaw<Array<{ one: number }>>`SELECT 1 AS one` `` and returns the success object.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test --workspace @daystackup/api -- database-health.service.spec.ts`
Expected: PASS with 1 test.

- [ ] **Step 5: Write the failing controller tests**

Create `apps/api/src/database/database.controller.spec.ts`:
- with a mocked `DatabaseHealthService` returning the success object, `checkDatabase()` resolves to that object
- with a mocked service rejecting `new Error("connection refused")`, `checkDatabase()` rejects with `ServiceUnavailableException`; `getResponse()` equals `{ status: "error", database: "down" }`
- spy on `Logger.prototype.error` with an empty implementation so the test output stays clean

- [ ] **Step 6: Run the controller test to verify it fails**

Run: `npm run test --workspace @daystackup/api -- database.controller.spec.ts`
Expected: FAIL because `./database.controller.js` does not exist.

- [ ] **Step 7: Implement `DatabaseController` and register it**

Add `@Controller("health")` with `@Get("database")`, inject `DatabaseHealthService`, catch errors, log the error server-side, and throw `new ServiceUnavailableException({ status: "error", database: "down" })`. Add the controller and service to `DatabaseModule`.

- [ ] **Step 8: Run the test to verify it passes**

Run: `npm run test --workspace @daystackup/api`
Expected: PASS for all API unit tests.

- [ ] **Step 9: Commit**

```bash
git add apps/api/src/database
git commit -m "feat(api): add read-only database readiness endpoint"
```

---

### Task 3: Wire config and database module into the app

**Files:**
- Modify: `apps/api/src/app.module.ts`
- Modify: `apps/api/test/app.e2e-spec.ts`

**Interfaces:**
- Consumes: `DatabaseModule` from Task 1, `DatabaseController` from Task 2
- Produces: `GET /api/health/database` available on the running API

- [ ] **Step 1: Write the failing e2e test**

Add to `apps/api/test/app.e2e-spec.ts` a case that requests `/api/health/database` and expects HTTP 200 with `{ status: "ok", database: "up" }`. Keep the existing `/api/health` case unchanged.

- [ ] **Step 2: Run the e2e test to verify it fails**

Run: `npm run test:e2e:api`
Expected: the new case fails with HTTP 404 while the existing case passes.

- [ ] **Step 3: Wire the modules**

In `apps/api/src/app.module.ts`, import:
- `ConfigModule.forRoot({ isGlobal: true, envFilePath: [".env", "../../.env"] })`
- `DatabaseModule`

Keep `AppController` and `AppService` registered. Use `../../.env` because npm workspace scripts run with `apps/api` as the working directory.

- [ ] **Step 4: Run the e2e test to verify it passes**

Run: `npm run test:e2e:api`
Expected: PASS with both cases. This uses the local Docker PostgreSQL from the repo `.env`; it is read-only.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/app.module.ts apps/api/test/app.e2e-spec.ts
git commit -m "feat(api): load configuration and database module in Nest"
```

---

### Task 4: Runtime wiring, documentation, and full verification

**Files:**
- Modify: `docker-compose.yml` (API env/DB wiring)
- Modify: `Dockerfile` (Prisma schema/config before install; generate client)
- Modify: `package.json` (root `dev:api` generates Prisma Client first)
- Modify: `README.md` (API database integration)
- Modify: `AGENTS.md` (API database state and commands)
- Modify: `docs/all_features.md` (API database integration)
- Modify: `docs/monorepo-migration-summary.md` (add the Prompt 2 progress section)
- Modify: `apps/api/README.md` (database usage)

**Interfaces:**
- Consumes: Tasks 1–3
- Produces: documented, container-ready API that reads the same database as the web app

- [ ] **Step 1: Update Docker runtime wiring**

In `docker-compose.yml`, give the `api` service `env_file: [.env]`, override `DATABASE_URL` to `postgresql://postgres:postgres@db:5432/daystackup?schema=public`, and make it depend on `db`. In `Dockerfile`, copy `prisma/` and `prisma.config.ts` before `npm ci`, then run `npx prisma generate` so a fresh image has the generated client.

- [ ] **Step 2: Update the root dev script**

Change `dev:api` to run `npm run prisma:generate` before starting Nest, matching `dev:web`.

- [ ] **Step 3: Update documentation**

Document in `README.md`, `AGENTS.md`, `docs/all_features.md`, and `apps/api/README.md` that the API now uses the shared Prisma schema, connects with the PostgreSQL adapter, exposes `GET /api/health/database`, and never needs migrations run for this integration. Add a `## Prompt 2 — Integrate Prisma and PostgreSQL` section to `docs/monorepo-migration-summary.md` in the same bulleted style as Prompts 0 and 1, and update its title to cover Prompts 0–2.

- [ ] **Step 4: Run static verification**

Run: `npm run lint`
Expected: both workspaces pass.

Run: `npm run build`
Expected: Prisma Client generates and both workspaces build.

- [ ] **Step 5: Run database integrity checks (read-only)**

Run: `npm run db:status`
Expected: "Database schema is up to date!" and no migration is applied.

Run a read-only count query against every existing table through the Docker database and compare the values with the pre-change counts recorded in the ledger. Expected: every count is unchanged.

- [ ] **Step 6: Run the API e2e check**

Run: `npm run test:e2e:api`
Expected: both health cases pass.

- [ ] **Step 7: Verify the Docker API can reach the database**

Run: `docker compose up -d --build api`
Expected: the API container becomes healthy, and `curl http://localhost:3001/api/health/database` returns `{"status":"ok","database":"up"}`.

- [ ] **Step 8: Commit**

```bash
git add docker-compose.yml Dockerfile package.json README.md AGENTS.md docs/all_features.md docs/monorepo-migration-summary.md apps/api/README.md
git commit -m "chore(api): wire Prisma database into Docker and docs"
```
