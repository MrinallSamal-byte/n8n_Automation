import type { PrismaClient, WorkspaceRole } from "@automation-platform/db";
import { IntegrationStatus } from "@automation-platform/db";
import { n8nIntegrationInstanceInputSchema } from "@automation-platform/shared";
import type { N8nConnector } from "@automation-platform/integrations";
import { requireWorkspaceRole } from "./workspace-service.js";

export async function createIntegrationInstance(input: {
  prisma: PrismaClient;
  workspaceId: string;
  userId: string;
  payload: unknown;
}) {
  await requireWorkspaceRole({
    prisma: input.prisma,
    workspaceId: input.workspaceId,
    userId: input.userId,
    minimumRole: "admin" as WorkspaceRole
  });

  const payload = n8nIntegrationInstanceInputSchema.parse(input.payload);
  const integration = await input.prisma.integration.findUniqueOrThrow({
    where: { key: "n8n" }
  });

  return input.prisma.integrationInstance.create({
    data: {
      workspaceId: input.workspaceId,
      integrationId: integration.id,
      createdByUserId: input.userId,
      label: payload.label,
      baseUrl: payload.baseUrl,
      signInUrl: payload.signInUrl,
      mcpSettingsUrl: payload.mcpSettingsUrl,
      usersSettingsUrl: payload.usersSettingsUrl,
      webhookBaseUrl: payload.webhookBaseUrl,
      authMethod: payload.authMethod,
      status: IntegrationStatus.attention_required,
      capabilityFlags: {} as never
    }
  });
}

export async function probeN8nInstance(input: {
  prisma: PrismaClient;
  n8nConnector: N8nConnector;
  integrationInstanceId: string;
}) {
  const instance = await input.prisma.integrationInstance.findUniqueOrThrow({
    where: { id: input.integrationInstanceId }
  });

  const capabilities = await input.n8nConnector.detectCapabilities({
    id: instance.id,
    label: instance.label,
    baseUrl: instance.baseUrl ?? "",
    signInUrl: instance.signInUrl,
    mcpSettingsUrl: instance.mcpSettingsUrl,
    usersSettingsUrl: instance.usersSettingsUrl,
    webhookBaseUrl: instance.webhookBaseUrl,
    authMethod: instance.authMethod,
    capabilityFlags: (instance.capabilityFlags as Record<string, unknown> | null) ?? {}
  });

  await input.prisma.integrationInstance.update({
    where: { id: instance.id },
    data: {
      capabilityFlags: capabilities as never,
      status: capabilities.authCheck ? IntegrationStatus.connected : IntegrationStatus.attention_required,
      lastHealthCheckAt: new Date(),
      lastHealthCheckResult: capabilities as never
    }
  });

  return capabilities;
}
