# Architecture

```mermaid
flowchart LR
  User[User Browser]
  Web[Next.js Web App\nApp Platform Service]
  API[Fastify API\nApp Platform Service]
  Worker[Queue Worker\nApp Platform Worker]
  Job[Maintenance Job\nApp Platform Job]
  PG[(Managed PostgreSQL)]
  Redis[(Managed Redis/Valkey)]
  Spaces[(DigitalOcean Spaces)]
  OR[OpenRouter]
  N8N[n8n Instances]
  MCP[MCP Servers]

  User --> Web
  Web --> API
  API --> PG
  API --> Redis
  API --> Spaces
  API --> OR
  API --> N8N
  API --> MCP
  Worker --> Redis
  Worker --> PG
  Worker --> Spaces
  Worker --> OR
  Worker --> N8N
  Worker --> MCP
  Job --> PG
```

## Service shape

- `apps/web`
  - Next.js App Router UI
  - operational dashboards, builder, traces, approvals, settings
- `apps/api`
  - Fastify API
  - auth, workspace/project CRUD, automation intent intake, integrations, approvals, SSE traces
- `apps/worker`
  - BullMQ queue worker
  - typed workflow execution, dry-runs, approvals, artifacts, linked automation calls
- `packages/agents`
  - agent contracts, prompts, OpenRouter routing, fallback model policy
- `packages/workflow-engine`
  - typed workflow DSL, validators, runtime, cycle detection
- `packages/mcp`
  - MCP discovery, policy gates, allowlists, audit callbacks
- `packages/integrations`
  - n8n connector with capability detection and sync/execute helpers
- `packages/db`
  - Prisma schema, client, seed
- `packages/shared`
  - zod schemas, logger, crypto, queue names, errors

## Runtime safety model

- No persistent reliance on local container filesystem
- Artifacts written to Spaces-compatible object storage
- PostgreSQL is the durable system of record
- Redis/Valkey is used only for queueing and short-lived coordination
- Secrets are encrypted at rest and redacted in logs
- MCP and HTTP calls pass through outbound host allowlists
- Approval nodes create explicit human-in-the-loop holds
- Linked automation cycles are blocked before link creation
- Workflow runtime enforces step limits and loop limits

## Agent flow

1. Intake agent distills the goal.
2. Clarifier agent asks only blocking questions.
3. Planner agent creates a typed execution plan.
4. Integration agent resolves required connections and credentials.
5. Builder agent assembles a workflow blueprint.
6. Critic agent blocks unsafe or incomplete runs.
7. Executor agent drives runtime execution.
8. Memory agent stores reusable, non-secret facts.

## Runtime modes

- `native`
  - run entirely in the typed workflow engine
- `n8n`
  - defer key workflow steps to a selected n8n instance
- `hybrid`
  - keep planning, approvals, memory, and safety in-platform while delegating selected execution segments to n8n

