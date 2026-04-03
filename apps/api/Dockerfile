FROM node:20-bookworm-slim AS base
WORKDIR /app

COPY package.json tsconfig.base.json vitest.config.ts ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/agents/package.json packages/agents/package.json
COPY packages/workflow-engine/package.json packages/workflow-engine/package.json
COPY packages/mcp/package.json packages/mcp/package.json
COPY packages/integrations/package.json packages/integrations/package.json

RUN npm install --workspaces

COPY . .

RUN npm run build --workspace @automation-platform/shared \
  && npm run db:generate --workspace @automation-platform/db \
  && npm run build --workspace @automation-platform/db \
  && npm run build --workspace @automation-platform/workflow-engine \
  && npm run build --workspace @automation-platform/mcp \
  && npm run build --workspace @automation-platform/integrations \
  && npm run build --workspace @automation-platform/agents \
  && npm run build --workspace @automation-platform/api

EXPOSE 4000

CMD ["node", "apps/api/dist/server.js"]
