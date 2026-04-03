import type { Queue } from "bullmq";
import type { PrismaClient } from "@automation-platform/db";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { AutomationOrchestrator, AgentModelRouter } from "@automation-platform/agents";
import type { N8nConnector } from "@automation-platform/integrations";
import type { McpRegistry } from "@automation-platform/mcp";
import type { Logger } from "pino";
import type { S3Client } from "@aws-sdk/client-s3";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

export interface AppServices {
  prisma: PrismaClient;
  logger: Logger;
  env: {
    APP_ORIGIN: string;
    INTERNAL_WEB_BASE_URL: string;
    SESSION_TTL_HOURS: number;
    SECRET_ENCRYPTION_KEY: string;
    STORAGE_BUCKET: string;
    STORAGE_REGION: string;
    STORAGE_ENDPOINT: string;
    OUTBOUND_HTTP_ALLOWLIST: string;
  };
  queues: {
    execution: Queue;
    publication: Queue;
  };
  orchestrator: AutomationOrchestrator;
  modelRouter: AgentModelRouter;
  n8nConnector: N8nConnector;
  mcpRegistry: McpRegistry;
  s3: S3Client;
}

export interface AuthedRequest extends FastifyRequest {
  currentUser: AuthenticatedUser;
}

export type RouteHandler<TRequest extends FastifyRequest = FastifyRequest> = (
  request: TRequest,
  reply: FastifyReply
) => Promise<unknown>;

