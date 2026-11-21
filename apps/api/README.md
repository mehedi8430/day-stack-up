# DayStackUp API

NestJS API workspace generated with the official NestJS CLI.

The API exposes `GET /api/health` (liveness) and `GET /api/health/database` (read-only PostgreSQL readiness) on port 3001. It reuses the root Prisma 7 schema through `@prisma/client` and `@prisma/adapter-pg`. Existing authentication and product business logic remain in `apps/web`; this service does not own user-facing data yet and does not run migrations.

The API loads environment variables from the repository `.env` with `@nestjs/config` and requires `DATABASE_URL` or `SUPABASE_DATABASE_URL`. Docker Compose overrides `DATABASE_URL` to the Compose `db` host. Run only read-only database checks here; do not run `prisma migrate` from the API workspace.

Run commands from the repository root:

```bash
npm run prisma:generate   # if the generated client is missing or schema changed
npm run dev:api
npm run test --workspace @daystackup/api
npm run test:e2e:api
```

The last command needs the local PostgreSQL database from `docker compose up -d db`; its database check is read-only.

In Docker Compose, the API is available at `http://localhost:3001`; other services on the Compose network call it at `http://api:3001`.
