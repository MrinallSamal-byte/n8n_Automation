# DigitalOcean-First Multi-Agent Automation Platform

This repository contains a production-minded TypeScript monorepo for building, validating, dry-running, and publishing automations from natural language. It is designed around DigitalOcean App Platform, Managed PostgreSQL, Redis-compatible queueing, and Spaces object storage.

## What is implemented

- Next.js web app with:
  - landing page
  - auth page
  - dashboard
  - projects view
  - automation builder chat
  - clarification inbox
  - integrations and n8n pages
  - dry-run page
  - execution history and live trace page
  - approval center
  - audit log viewer
  - settings page
- Fastify API with endpoints for:
  - auth
  - workspaces and projects
  - conversations and messages
  - clarification inbox and answers
  - automation intent submission
  - workflow preview
  - publish/version/clone/fork
  - automation link and unlink
  - integrations and n8n probes
  - execution start/cancel/detail/SSE stream
  - approvals
  - audit logs
  - model registry settings
  - liveness and readiness
- Worker service with:
  - BullMQ queue processing
  - typed workflow execution
  - dry-run behavior
  - approval nodes
  - memory reads and writes
  - artifact writes to Spaces-compatible storage
  - n8n integration calls
  - MCP tool gateway usage
- Shared packages for:
  - agent contracts and OpenRouter fallback policy
  - workflow DSL/runtime and link-cycle detection
  - Prisma schema and seed data
  - MCP registry and approval-aware tool calling
  - n8n connector with capability probing
  - shared zod schemas, logging, crypto, queue names, and errors
- Tests for:
  - workflow runtime
  - agent orchestration
  - MCP controls
  - n8n capability handling
  - model fallback
  - secret redaction
  - API readiness/auth
  - end-to-end orchestration scenarios

## Repo layout

```text
apps/
  web/
  api/
  worker/
packages/
  agents/
  workflow-engine/
  mcp/
  integrations/
  db/
  shared/
docs/
  architecture.md
  digitalocean-deployment.md
  sample-automation-prompts.md
```

## Local development

Use Node.js 20 or newer locally. The Dockerfiles and DigitalOcean deployment target Node 20.

1. Install dependencies.

```bash
npm install --cache /tmp/npm-cache
```

2. Copy the environment file and edit values if needed.

```bash
cp .env.example .env
```

3. Start local infrastructure.

```bash
docker compose up -d postgres valkey minio
```

4. Generate the Prisma client, run migrations, and seed.

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

5. Start the monorepo locally.

```bash
npm run dev
```

## Local Docker Compose

To run the full stack in containers:

```bash
docker compose up --build
```

## Build and test

```bash
npm run build
npm run test
```

## DigitalOcean deployment

Use the App Platform spec in [`.do/app.yaml`](/home/mrinall-samal/Projects/n8n_automation/.do/app.yaml) and follow [the deployment guide](/home/mrinall-samal/Projects/n8n_automation/docs/digitalocean-deployment.md).

If you already have a DigitalOcean managed PostgreSQL cluster, set `DATABASE_URL` as an App Platform secret and use the cluster's private/VPC hostname for the deployed `api` and `worker` services.

## Database commands

```bash
npm run db:generate
npm run db:migrate
npm run db:deploy
npm run db:seed
```

## Exact service commands

- Web dev: `npm run dev --workspace @automation-platform/web`
- API dev: `npm run dev --workspace @automation-platform/api`
- Worker dev: `npm run dev --workspace @automation-platform/worker`
- Worker maintenance: `npm run maintenance --workspace @automation-platform/worker`
- Web build: `npm run build --workspace @automation-platform/web`
- API build: `npm run build --workspace @automation-platform/api`
- Worker build: `npm run build --workspace @automation-platform/worker`

## Architecture diagram

See [architecture.md](/home/mrinall-samal/Projects/n8n_automation/docs/architecture.md).

## Implementation checklist

- [x] TypeScript monorepo with web, API, worker, and shared packages
- [x] Prisma schema for core platform entities
- [x] Typed workflow engine with safe runtime nodes and link-cycle detection
- [x] OpenRouter model router with per-agent chains and fallback policy
- [x] MCP registry with discovery, allowlists, approval hints, and audit hooks
- [x] n8n connector with capability detection and instance metadata
- [x] Fastify API surface for required product flows
- [x] Next.js UI for the requested operational views
- [x] BullMQ worker for background execution
- [x] Dockerfiles, compose, env template, App Platform spec, and deployment docs
- [x] Seed data and sample prompts
- [x] Unit, API, and end-to-end test coverage foundation

## Current implementation boundaries

- The agent layer is intentionally deterministic-first and uses heuristics as a safe fallback path. The OpenRouter model router is implemented and available, but the orchestration path currently prefers deterministic contracts before optional model usage.
- n8n capability probing and workflow sync are implemented, but exact per-instance auth token exchange flows still depend on the target n8n deployment and should be wired through the chosen OAuth/session strategy.
- MCP support is implemented as a guarded JSON-RPC HTTP gateway. Additional transports can be added behind the same registry interface without changing the workflow runtime.
