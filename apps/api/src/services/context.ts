import { Queue } from "bullmq";
import { S3Client } from "@aws-sdk/client-s3";
import { Redis } from "ioredis";
import { prisma } from "@automation-platform/db";
import { AutomationOrchestrator, AgentModelRouter } from "@automation-platform/agents";
import { N8nConnector } from "@automation-platform/integrations";
import { McpRegistry } from "@automation-platform/mcp";
import { createLogger, QUEUES } from "@automation-platform/shared";
import { apiEnv } from "../env.js";
import type { AppServices } from "../types.js";

export function buildServices(): AppServices {
  const logger = createLogger("api");
  const redis = new Redis(apiEnv.REDIS_URL, {
    maxRetriesPerRequest: null
  });
  const modelRouter = new AgentModelRouter({
    apiKey: apiEnv.OPENROUTER_API_KEY,
    baseUrl: apiEnv.OPENROUTER_BASE_URL,
    budgetUsd: apiEnv.DEFAULT_AGENT_BUDGET_USD
  });

  return {
    prisma,
    logger,
    env: apiEnv,
    queues: {
      execution: new Queue(QUEUES.execution, { connection: redis }),
      publication: new Queue(QUEUES.publication, { connection: redis })
    },
    orchestrator: new AutomationOrchestrator(modelRouter),
    modelRouter,
    n8nConnector: new N8nConnector(),
    mcpRegistry: new McpRegistry(),
    s3: new S3Client({
      region: apiEnv.STORAGE_REGION,
      endpoint: apiEnv.STORAGE_ENDPOINT,
      forcePathStyle: false,
      credentials: {
        accessKeyId: apiEnv.STORAGE_ACCESS_KEY_ID,
        secretAccessKey: apiEnv.STORAGE_SECRET_ACCESS_KEY
      }
    })
  };
}
