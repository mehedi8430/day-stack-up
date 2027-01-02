# DayStackUp API

NestJS API workspace generated with the official NestJS CLI.

The API serves `GET /api/health` (liveness), `GET /api/health/database` (read-only PostgreSQL readiness), and Swagger docs at `/api/docs` on port 3001. It reuses the root Prisma 7 schema through `@prisma/client` and `@prisma/adapter-pg`, verifies Supabase access tokens, and owns the authenticated feature endpoints for habits, planner tasks, milestones, settings, focus sessions, analytics, and content tracking. Every product query is scoped by the authenticated `userId`; the API does not run migrations. Pomodoro completion notifications are browser-only, so the API exposes no notification preferences, prompt state, or notification history.

The API loads environment variables from the repository `.env` with `@nestjs/config` and requires `DATABASE_URL` or `SUPABASE_DATABASE_URL`. It also reads `SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_ANON_KEY`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` for token verification. `POST /api/auth/local-bootstrap` inserts the verified user into the local `auth.users` stub only when `LOCAL_AUTH_BOOTSTRAP=1`; Docker Compose sets that flag on the API service. Run only read-only database checks here; do not run `prisma migrate` from the API workspace.

Run commands from the repository root:

```bash
npm run prisma:generate   # if the generated client is missing or schema changed
npm run dev:api
npm run test --workspace @daystackup/api
npm run test:e2e:api
```

The last command needs the local PostgreSQL database from `docker compose up -d db`; its database check is read-only. It also skips the two-user isolation tests by default. To run those against local Docker Postgres, use `API_ISOLATION_E2E=1 npm run test:e2e:api`. They seed two synthetic users, verify that one token cannot read or mutate the other's rows, and delete only those synthetic rows.

In Docker Compose, the API is available at `http://localhost:3001`; other services on the Compose network call it at `http://api:3001`.
