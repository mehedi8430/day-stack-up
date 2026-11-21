# DayStackUp

A personal productivity system built with **Next.js**, **Prisma**, and **Supabase**. Build consistent habits, track daily progress, plan tasks, use focused work timers, manage milestones, and explore analytics — with multi-user support out of the box.

[![Live Demo](https://daystackup.vercel.app/)](https://daystackup.vercel.app/)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61dafb)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)](https://www.typescriptlang.org)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748)](https://www.prisma.io)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_&_Auth-3fcf8e)](https://supabase.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8)](https://tailwindcss.com)

## Features

- **Email & password authentication** — sign up, log in, and log out, with protected routes that redirect unauthenticated visitors to the login page.
- **Multi-user by design** — every query is scoped to the signed-in user, and Postgres Row Level Security is enabled on all tables as defense-in-depth.
- **Home progress dashboard** — weekly progress, daily check-ins, per-habit progress, and quick links to Calendar, Milestones, Planner, and Analytics.
- **Habit calendar** — week, month, and rolling 15-day grid views with one-click completion toggles and per-range done counters; habits appear from their creation date, and earlier dates cannot be checked.
- **Habit categories & goals** — tag each habit with a color-coded category (Health, Mind, Work, Fitness, Other) and a written goal, plus a **weekly target** (every day or N days per week, e.g. "exercise 5 days a week"); target changes take effect from the start of the current Saturday–Friday week, while earlier weeks retain their historical target.
- **Drag-and-drop ordering** — rearrange habits into the order that works for you.
- **Habit notes** — click any habit's name to attach free-form notes.
- **Milestones** — break each habit into tracked milestones with start/target dates, details, resources, and progress statuses.
- **Daily planner** — plan each day with time-blocked tasks (start time, duration, priority, notes, and a planned → in-progress → done → skipped workflow), plus a month-anchored week strip for a whole-week overview.
- **Analytics dashboard** — completion rates, per-habit and daily-score charts, time worked from planner tasks, current and best streaks, and a GitHub-style yearly heatmap.
- **Target-aware progress** — weekly and monthly calculations respect each habit's weekly target, proportional targets, overachievement (>100%), and effective-dated target changes; progress appears on the Home dashboard, Calendar, and Analytics rather than a separate Progress page.
- **Dark & light mode** — switch themes from the header.

## Tech Stack

| Layer           | Technology                         |
| --------------- | ---------------------------------- |
| Framework       | Next.js 16 (App Router) · React 19 · NestJS 12 |
| Language        | TypeScript                         |
| Database & Auth | Supabase (Postgres + Auth)         |
| Data access     | Prisma Client + `@prisma/adapter-pg` (NestJS API only) |
| Schema & migrations | Prisma (`prisma/schema.prisma`) |
| Client state    | Zustand                            |
| Styling         | Tailwind CSS v4                    |
| UI components   | shadcn/ui (Radix primitives)       |
| Charts          | Recharts                           |
| Drag & drop     | dnd-kit                            |
| Dates           | date-fns                           |

## Getting Started

### Prerequisites

- Node.js 20.19+ or 22.12+
- A free [Supabase](https://supabase.com) account

### 1. Set Up Supabase

1. Create a new project at [supabase.com](https://supabase.com).
2. Set up the database schema: the schema and RLS migrations live in `prisma/migrations/`. Put the Supabase Postgres connection string in `SUPABASE_DATABASE_URL` in `.env`, then apply the migrations with `npm run db:deploy`. The Prisma CLI reads `.env` via `dotenv/config` (it does **not** read `.env.local`). Prisma uses `DATABASE_URL` when set and falls back to `SUPABASE_DATABASE_URL`; locally, `DATABASE_URL` points at Docker Postgres. For production, configure `SUPABASE_DATABASE_URL` as a deployment secret and set `LOCAL_AUTH_BOOTSTRAP=0` (or leave it unset).
   - Use the **Session Pooler** connection string (Supabase → **Connect → Session pooler**, host `aws-0-[region].pooler.supabase.com`). Supabase's direct host (`db.[project-ref].supabase.co`) is **IPv6-only**, so it fails with `P1001: Can't reach database server` on IPv4-only networks.
   - If the database **already has these tables** (e.g. migrated from the old `supabase/migrations`), do not re-run the create migrations. Baseline the existing history once instead, then deploy:
     ```bash
     for m in 20261013090000_auth_bootstrap 20261013100000_init 20261013110000_constraints 20261013120000_rls; do
       npx prisma migrate resolve --applied "$m"
     done
     npm run db:deploy
     ```
     This only records the migrations as applied; it does not run their SQL or touch existing data.
3. Under **Authentication → Providers**, enable **Email/Password**.
4. From **Project Settings → API**, copy your project URL and anon key. The API verifies each user's Supabase access token; no service role key is required.

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase credentials:

```bash
cp -n .env.example .env
```

| Variable                        | Description                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`      | Your Supabase project URL                                                            |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anonymous key                                                                 |
| `DATABASE_URL`                  | Postgres connection string; takes precedence when set (local Docker Postgres in dev) |
| `SUPABASE_DATABASE_URL`         | Supabase Postgres string (prefer the Session Pooler IPv4 host); used when `DATABASE_URL` is not set |
| `LOCAL_AUTH_BOOTSTRAP`          | Set to `1` only for local Docker Postgres; read by the API bootstrap endpoint. Set to `0` or leave unset in production. |
| `API_BASE_URL`                  | Origin of the NestJS API (`http://localhost:3001` locally; overridden in Docker). The web client appends `/api`; set it before `next build` because the `/backend` rewrite is resolved at build time. |

### 3. Install and Run

Supabase Auth owns sessions, the Next.js app renders the UI, and the NestJS API owns product data access through the shared Prisma schema. The API exposes liveness, a read-only database readiness check, authenticated feature endpoints, and Swagger docs at `/api/docs`. Start local Postgres (Docker), generate Prisma Client, and apply the existing migrations:

```bash
npm install
docker compose up -d db   # local Postgres 16 on :5432
npm run prisma:generate   # build the Prisma Client used by the API
npm run db:deploy         # apply migrations to the local database
```

Run `npm run dev` to start the Next.js app and NestJS API together. Next.js uses port 3000 (or the next available port); the API uses port 3001. Set `API_PORT` to use another API port if needed. Stop any Docker web/API containers first if they already occupy those ports. Open [http://localhost:3000](http://localhost:3000) — you'll be redirected to `/login`. Create an account via **Sign up**, then track habits from Home or open the calendar at `/calendar`. Visit [http://localhost:3000/architecture-demo](http://localhost:3000/architecture-demo) to see Next.js call `GET http://localhost:3001/api/health`. For local auth to work against the Docker database, keep `LOCAL_AUTH_BOOTSTRAP=1` in `.env`: the API reads it when the login route calls `POST /api/auth/local-bootstrap`, mirroring the signed-in Supabase user into the local `auth.users` stub required by the `user_id` foreign keys.

To run the web app, NestJS API, and Postgres together in Docker, use `docker compose up --build`. The existing `daystackup_pgdata` database volume is retained.

## Project Structure

```
apps/
├── web/
│   ├── src/              # Next.js UI, API clients, and shared code
│   ├── public/           # Static assets
│   └── scripts/          # Existing tests and root-env-aware Next.js runner
└── api/
    └── src/              # NestJS API (auth, feature endpoints, and shared Prisma access)
prisma/
├── schema.prisma        # Schema source of truth
└── migrations/          # Migration history (tables, constraints, RLS)
```

## Available Scripts

| Command               | Description                                                  |
| --------------------- | ------------------------------------------------------------ |
| `npm run dev`         | Generate Prisma Client and start Next.js (:3000) and NestJS (:3001) together |
| `npm run dev:api`     | Start NestJS in watch mode on port 3001 (run `prisma:generate` after schema changes) |
| `npm run build`       | Generate Prisma Client and build both workspaces             |
| `npm start`           | Serve the Next.js production build                           |
| `npm run start:api`   | Serve the NestJS production build                            |
| `npm run lint`        | Lint both workspaces                                         |
| `npm run db:migrate`  | Create/apply a migration in local dev (`prisma migrate dev`); requires `DATABASE_URL` |
| `npm run db:deploy`   | Apply pending migrations (`prisma migrate deploy`)           |
| `npm run db:status`   | Show migration status (`prisma migrate status`)              |
| `npm run db:studio`   | Open Prisma Studio (`prisma studio`)                         |
| `npm run db:validate` | Validate `prisma/schema.prisma`                              |
| `npm run test`        | Run web calculation tests and NestJS unit tests              |
| `npm run test:e2e:api`| Run NestJS liveness, readiness, and auth-boundary HTTP tests   |

`prisma migrate dev` uses `DATABASE_URL`, falling back to `SUPABASE_DATABASE_URL` when it is unset. Keep `DATABASE_URL` pointed at the local Docker database when creating migrations — do not run `db:migrate` against Supabase. Use `npm run db:deploy` for the Supabase database.

The production build runs `prisma generate` first, so the generated client exists on a fresh install before the API compiles. The NestJS API reads `DATABASE_URL` or `SUPABASE_DATABASE_URL` through `@nestjs/config`, connects with `@prisma/adapter-pg`, verifies Supabase bearer tokens, scopes every product query by the authenticated `userId`, and exposes `GET /api/health/database` for a read-only `SELECT 1` check. No migration is needed for this integration.
