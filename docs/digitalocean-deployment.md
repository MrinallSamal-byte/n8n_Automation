# DigitalOcean Deployment Guide

## Target shape

- App Platform service: `web`
- App Platform service: `api`
- App Platform worker: `worker`
- App Platform job: `maintenance`
- Managed PostgreSQL: `db`
- Managed Redis/Valkey-compatible cache: external `REDIS_URL`
- Spaces bucket for artifacts and exports

## 1. Provision managed services

1. Create or reuse a DigitalOcean Managed PostgreSQL cluster.
2. Create a Managed Redis/Valkey-compatible cluster, or provide another Redis-compatible `REDIS_URL`.
3. Create a Spaces bucket for workflow artifacts and execution snapshots.
4. Generate Spaces access keys with read/write access to that bucket.

Do not start migrations while the PostgreSQL cluster status is still `CREATING`. Wait until DigitalOcean marks it available.

For App Platform services running inside DigitalOcean, prefer the database VPC/private hostname in `DATABASE_URL`.

Example production Prisma URL:

```bash
DATABASE_URL=postgresql://doadmin:<URL_ENCODED_PASSWORD>@private-db-host:25060/defaultdb?schema=public&sslmode=require
```

For local development from your laptop, use the public hostname instead of the private VPC hostname.

## 2. Set required environment variables

Use `.env.example` as the source of truth. The minimum production variables are:

- `DATABASE_URL`
- `REDIS_URL`
- `OPENROUTER_API_KEY`
- `SESSION_SECRET`
- `SECRET_ENCRYPTION_KEY`
- `STORAGE_BUCKET`
- `STORAGE_REGION`
- `STORAGE_ENDPOINT`
- `STORAGE_ACCESS_KEY_ID`
- `STORAGE_SECRET_ACCESS_KEY`
- `OUTBOUND_HTTP_ALLOWLIST`
- `APP_ORIGIN`
- `INTERNAL_WEB_BASE_URL`

## 3. Import the App Platform spec

1. Push this repository to GitHub.
2. In DigitalOcean App Platform, create a new app from the repo.
3. Import `.do/app.yaml`.
4. Set `DATABASE_URL` in the App Platform UI using the private PostgreSQL connection string.
5. Set the remaining secrets and env vars in the App Platform UI.
6. Adjust instance sizes if you expect heavier queue concurrency.

## 4. Run database setup

Run these commands during the first deploy or from a trusted shell:

```bash
npm install --cache /tmp/npm-cache
npm run db:generate
npm run db:migrate
npm run db:seed
```

For production rollouts, use:

```bash
npm run db:generate
npm run db:deploy
```

## 5. Health and readiness

- Liveness: `GET /health/live`
- Readiness: `GET /health/ready`

The readiness check confirms PostgreSQL and Redis reachability.

## 6. Rolling-safe deployment notes

- Keep `web`, `api`, and `worker` as separate components.
- Do not persist files to local disk.
- Use Spaces for artifacts, workflow exports, and snapshots.
- Avoid direct public worker ingress.
- Keep worker concurrency aligned with Redis throughput and PostgreSQL connection limits.
- Use a pooled PostgreSQL connection string in production if your cluster exposes one. If not, use the direct managed PostgreSQL URL and keep API/worker concurrency conservative.

## 7. Recommended DigitalOcean sizing

- `web`: `basic-xs` to start
- `api`: `basic-s`
- `worker`: `basic-s`, scale horizontally if queue latency grows
- PostgreSQL: start with enough connections for API + worker + migrations

## 8. n8n deployment pattern

- Store each n8n instance as an `integration_instance`
- Configure:
  - `baseUrl`
  - `signInUrl`
  - `mcpSettingsUrl`
  - `usersSettingsUrl`
  - `webhookBaseUrl`
- Probe capabilities after connection
- Block execution with a visible "Needs attention" state if:
  - auth is expired
  - workflow write is unavailable
  - MCP exposure is required but not enabled
