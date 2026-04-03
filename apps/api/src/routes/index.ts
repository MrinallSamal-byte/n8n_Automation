import type { FastifyInstance } from "fastify";
import type { AppServices } from "../types.js";
import { registerApprovalRoutes } from "./approvals.js";
import { registerAuditRoutes } from "./audit.js";
import { registerAuthRoutes } from "./auth.js";
import { registerAutomationRoutes } from "./automations.js";
import { registerClarificationRoutes } from "./clarifications.js";
import { registerConversationRoutes } from "./conversations.js";
import { registerExecutionRoutes } from "./executions.js";
import { registerHealthRoutes } from "./health.js";
import { registerIntegrationRoutes } from "./integrations.js";
import { registerSettingsRoutes } from "./settings.js";
import { registerWorkspaceRoutes } from "./workspaces.js";

export async function registerRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  await registerHealthRoutes(app, services);
  await registerAuthRoutes(app, services);
  await registerWorkspaceRoutes(app, services);
  await registerConversationRoutes(app, services);
  await registerClarificationRoutes(app, services);
  await registerIntegrationRoutes(app, services);
  await registerAutomationRoutes(app, services);
  await registerExecutionRoutes(app, services);
  await registerApprovalRoutes(app, services);
  await registerAuditRoutes(app, services);
  await registerSettingsRoutes(app, services);
}
