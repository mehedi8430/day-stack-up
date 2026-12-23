# DayStackUp

A full-stack personal productivity system for building habits, planning focused work, tracking milestones, and reviewing progress. The UI is a Next.js app backed by a NestJS API, Supabase Auth, Prisma, and PostgreSQL.

[Live Demo](https://daystackup.vercel.app/) · [API docs](https://day-stack-up.onrender.com/api/docs) (local)

[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61dafb)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)](https://www.typescriptlang.org)
[![NestJS](https://img.shields.io/badge/NestJS-12-ea2845)](https://nestjs.com)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748)](https://www.prisma.io)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20Postgres-3fcf8e)](https://supabase.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8)](https://tailwindcss.com)

## Features

- Email/password and Google signup and login, logout, protected routes, and per-user data isolation.
- Home dashboard with target-aware weekly progress and daily habit check-ins.
- Habit creation and editing with categories, goals, notes, drag-and-drop ordering, and 1–7 day weekly targets.
- Effective-dated weekly-target history: target changes begin at the current Saturday–Friday week without rewriting earlier progress.
- Week, month, and rolling 15-day calendar views with creation-date eligibility and range progress counters.
- Milestone hubs and per-habit milestone management with status, dates, details, resources, and ordering.
- Daily planner with time blocks, priorities, status workflows, summaries, and a Saturday–Friday weekly strip.
- Cross-page focus timer with count-up and Pomodoro modes, pause/resume, drag positioning, task links, and persisted session state.
- Analytics with completion charts, streaks, work-time summaries, habit stability, and a target-aware yearly heatmap.
- Content tracker for collecting ideas, preparing channel drafts, planning publication, and reviewing results.
- Work-goal settings, dark/light themes, optimistic updates, toasts, responsive navigation, and onboarding UI.

## Architecture

```text
Browser / Server Components
           |
           | Supabase access token
           v
Next.js 16 web app (/backend same-origin rewrite)
           |
           v
NestJS API (:3001)
           |
           | @prisma/client + @prisma/adapter-pg
           v
PostgreSQL (Supabase or local Docker)
```

- Supabase owns authentication and sessions.
- The NestJS API owns product data access and verifies Supabase bearer tokens.
- Every private endpoint uses `SupabaseAuthGuard`; every Prisma product query filters by the authenticated `userId`.
- RLS policies remain enabled in the migrations as defense-in-depth.
- `serverApi` is used by server components and `browserApi` by client mutations. Both forward the access token.
- The API exposes liveness and database-readiness endpoints plus Swagger at `/api/docs`.

For a simple guide to the Content Tracker, see [docs/content-tracker-guide.md](docs/content-tracker-guide.md). For the complete behavior specification, see [docs/all_features.md](docs/all_features.md) and [docs/analytics-progress.md](docs/analytics-progress.md).

## Tech Stack

| Layer | Technology |
| --- | --- |
| Web | Next.js 16, React 19, TypeScript |
| API | NestJS 12, Zod, Swagger |
| Auth | Supabase Auth |
| Database | PostgreSQL, Prisma 7 |
| Data access | `@prisma/client` + `@prisma/adapter-pg` in the NestJS API |
| State | Zustand, TanStack Query |
| Styling | Tailwind CSS v4, shadcn/ui, Radix primitives |
| Charts and interaction | Recharts, dnd-kit, date-fns |

## Getting Started

### Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- Docker and Docker Compose for the local database, or a Supabase project

### 1. Configure Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Enable Email/Password under **Authentication → Providers**.
3. Copy the project URL and anonymous key from **Project Settings → API**.
4. Enable Google under **Authentication → Providers**, then add the Google OAuth client ID and secret in Supabase. Keep the secret out of application environment variables.
5. In Google Cloud, set the authorized redirect URI to the callback URL shown in the Supabase Google provider settings.
6. In Supabase URL Configuration, allow `http://localhost:3000/auth/callback` and `https://daystackup.vercel.app/auth/callback`. Add only the app origins you intend to use.
7. For production, use a Supabase session-pooler connection string for `SUPABASE_DATABASE_URL`. Supabase direct database hosts may be IPv6-only.

### 2. Configure environment variables

Copy the example file:

```bash
cp -n .env.example .env
```

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous/public key |
| `DATABASE_URL` | Prisma database URL; takes precedence and is used by local Docker |
| `SUPABASE_DATABASE_URL` | Supabase/Postgres URL used when `DATABASE_URL` is unset |
| `API_BASE_URL` | NestJS origin, for example `http://localhost:3001`; the web client appends `/api` |
| `LOCAL_AUTH_BOOTSTRAP` | Set to `1` only for local Docker; leave unset or `0` with real Supabase data |
| `API_PORT` | Optional API listen port, default `3001` |

The Prisma CLI reads `.env`, not `.env.local`. `prisma.config.ts` also tolerates missing database variables during build-time client generation.

### 3. Run locally

```bash
npm install
docker compose up -d db
npm run prisma:generate
npm run db:deploy
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The Next.js app uses port 3000 and the API uses port 3001. Create an account with `/signup`, then use Home or `/calendar`.

For local Docker auth, `LOCAL_AUTH_BOOTSTRAP=1` allows the guarded API bootstrap route to mirror a Supabase-authenticated user into the local `auth.users` stub. Do not enable this when pointing at real Supabase data.

To run the web app, API, and database entirely with Docker:

```bash
docker compose up --build
```

The Docker setup retains the `daystackup_pgdata` volume.

## Production database migrations

The [production migration workflow](.github/workflows/production-database-migrations.yml)
runs `prisma migrate deploy` after each push to `main`, including merges. Add a
GitHub environment named `production` and set its `SUPABASE_DATABASE_URL` secret
to the production Supabase session-pooler connection string. You can require
environment reviewers in GitHub settings if migrations should wait for approval.

## Deploy on Railway

The API and web app each have a standalone production image:

- [`Dockerfile.api.prod`](Dockerfile.api.prod) builds only the `@daystackup/api` workspace, generates the Prisma client, and runs `node apps/api/.nest/main.js` as the non-root `node` user on port `3001`.
- [`Dockerfile.web.prod`](Dockerfile.web.prod) builds the `@daystackup/web` Next.js app and serves it as the non-root `node` user on port `3000`. `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `API_BASE_URL` are supplied at build time because Next.js inlines public values and rewrites into the production bundle.

Create one Railway project with two GitHub-backed services from the `staging` branch:

| Setting | `api` service | `web` service |
| --- | --- | --- |
| Repository / branch | `mehedi8430/day-stack-up`, `staging` | `mehedi8430/day-stack-up`, `staging` |
| Builder | Dockerfile | Dockerfile |
| Dockerfile path | `Dockerfile.api.prod` | `Dockerfile.web.prod` |
| Build context | repository root | repository root |
| Public port | `3001` | `3000` |
| Health check | HTTP `GET /api/health` | HTTP `GET /login` |

Runtime environment variables for `api`:

| Variable | Value |
| --- | --- |
| `SUPABASE_DATABASE_URL` | Production Supabase session-pooler connection string (same secret as the GitHub `production` environment) |
| `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`) | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `SUPABASE_ANON_KEY`) | Supabase anonymous key |
| `PORT` | `3001` |

Runtime environment variables for `web`:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key |
| `API_BASE_URL` | Public API origin, for example `https://<your-api-url>` |
| `PORT` | `3000` |

Railway passes service variables to Docker builds as build args, so `Dockerfile.web.prod` receives the `NEXT_PUBLIC_*` values and `API_BASE_URL` automatically. Redeploy the `web` service after changing any of those variables so the client bundle is rebuilt.

Do not set `LOCAL_AUTH_BOOTSTRAP` on Railway, and leave `DATABASE_URL` unset unless overriding the app database. Migrations stay in the [production migration workflow](.github/workflows/production-database-migrations.yml); Railway only builds and runs the applications. With the GitHub repository connected, both services redeploy on every push to `staging`.

Verify the deployment:

```bash
curl https://<your-api-url>/api/health
curl https://<your-api-url>/api/health/database
curl https://<your-web-url>/login
curl https://<your-web-url>/backend/health
# Swagger UI: https://<your-api-url>/api/docs
```

The web app proxies browser requests through `/backend`, so no API CORS configuration is needed. Railway Free services may sleep after inactivity and take a moment to wake on the first request.

## Keep the Render API warm

The [scheduled GitHub Actions workflow](.github/workflows/ping-render-api.yml)
requests `https://day-stack-up.onrender.com/api/health` every five minutes.
You can also run it manually from the Actions tab with **Keep Render API warm**.
The request retries transient errors and allows time for a sleeping service to
wake up.

This is a best effort workaround. GitHub may delay scheduled workflows, so it
cannot guarantee that Render will always be warm. An always on Render plan is
the reliable way to prevent spin down.

## Project Structure

```text
apps/
├── web/
│   └── src/
│       ├── app/             # Pages and auth routes
│       ├── components/      # Shared UI
│       ├── lib/api/         # API contracts and clients
│       └── stores/          # Zustand client state
└── api/
    └── src/
        ├── auth/            # Supabase verification and guard
        ├── common/          # Shared schemas and contracts
        ├── database/        # Shared Prisma service
        └── features/        # Habits, planner, focus, milestones, settings, analytics, content
prisma/
├── schema.prisma            # Database schema source of truth
└── migrations/              # PostgreSQL, RLS, and constraint migrations
docs/                        # Feature and progress-calculation documentation
```

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js app and NestJS API together |
| `npm run dev:web` | Generate Prisma Client and start only Next.js |
| `npm run dev:api` | Start the NestJS API in watch mode |
| `npm run build` | Generate Prisma Client and build both workspaces |
| `npm start` | Serve the Next.js production build |
| `npm run start:api` | Serve the NestJS production build |
| `npm run lint` | Lint both workspaces |
| `npm run test` | Run web calculation tests and NestJS unit tests |
| `npm run test:e2e:api` | Run API liveness, readiness, and auth-boundary tests |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run db:migrate` | Create/apply a migration with `prisma migrate dev` |
| `npm run db:deploy` | Apply pending migrations |
| `npm run db:status` | Show migration status |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:validate` | Validate `prisma/schema.prisma` |

Use `DATABASE_URL` for local migrations. Keep migration development pointed at Docker/Postgres locally, and use `npm run db:deploy` for the Supabase database. Never run migrations from the API workspace.
