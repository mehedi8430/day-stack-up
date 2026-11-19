# DayStackUp API

NestJS API workspace generated with the official NestJS CLI.

The API currently exposes `GET /api/health` on port 3001. Existing authentication and product business logic remain in `apps/web`; this service does not connect to Prisma or the production database.

Run commands from the repository root:

```bash
npm run dev:api
npm run test --workspace @daystackup/api
npm run test:e2e:api
```

In Docker Compose, the API is available at `http://localhost:3001`; other services on the Compose network call it at `http://api:3001`.
