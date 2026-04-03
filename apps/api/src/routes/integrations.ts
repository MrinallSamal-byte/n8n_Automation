import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { assertCsrf, requireAuth } from "../auth.js";
import type { AppServices } from "../types.js";
import { createIntegrationInstance, probeN8nInstance } from "../services/integration-service.js";
import { requireWorkspaceRole } from "../services/workspace-service.js";

export async function registerIntegrationRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.get("/integrations/catalog", async (_request, reply) => {
    const integrations = await services.prisma.integration.findMany({
      orderBy: { name: "asc" }
    });
    return reply.send(integrations);
  });

  app.get("/workspaces/:workspaceId/integrations", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid() }).parse(request.params);
    await requireWorkspaceRole({ prisma: services.prisma, workspaceId: params.workspaceId, userId: user.id });

    const instances = await services.prisma.integrationInstance.findMany({
      where: { workspaceId: params.workspaceId },
      include: { integration: true }
    });

    return reply.send(instances);
  });

  app.get("/integrations/:integrationInstanceId", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ integrationInstanceId: z.string().uuid() }).parse(request.params);
    const instance = await services.prisma.integrationInstance.findUniqueOrThrow({
      where: { id: params.integrationInstanceId },
      include: { integration: true }
    });
    await requireWorkspaceRole({ prisma: services.prisma, workspaceId: instance.workspaceId, userId: user.id });
    return reply.send(instance);
  });

  app.post("/workspaces/:workspaceId/integrations/n8n", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid() }).parse(request.params);

    const instance = await createIntegrationInstance({
      prisma: services.prisma,
      workspaceId: params.workspaceId,
      userId: user.id,
      payload: request.body
    });

    return reply.send(instance);
  });

  app.patch("/integrations/:integrationInstanceId", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ integrationInstanceId: z.string().uuid() }).parse(request.params);
    const payload = z
      .object({
        label: z.string().min(2).optional(),
        baseUrl: z.string().url().optional(),
        signInUrl: z.string().url().optional(),
        mcpSettingsUrl: z.string().url().optional(),
        usersSettingsUrl: z.string().url().optional(),
        webhookBaseUrl: z.string().url().optional(),
        status: z.enum(["connected", "attention_required", "expired", "disabled", "disconnected"]).optional()
      })
      .parse(request.body);

    const instance = await services.prisma.integrationInstance.findUniqueOrThrow({
      where: { id: params.integrationInstanceId }
    });
    await requireWorkspaceRole({ prisma: services.prisma, workspaceId: instance.workspaceId, userId: user.id, minimumRole: "admin" });

    return reply.send(
      await services.prisma.integrationInstance.update({
        where: { id: instance.id },
        data: payload
      })
    );
  });

  app.delete("/integrations/:integrationInstanceId", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ integrationInstanceId: z.string().uuid() }).parse(request.params);
    const instance = await services.prisma.integrationInstance.findUniqueOrThrow({
      where: { id: params.integrationInstanceId }
    });
    await requireWorkspaceRole({ prisma: services.prisma, workspaceId: instance.workspaceId, userId: user.id, minimumRole: "admin" });

    return reply.send(
      await services.prisma.integrationInstance.delete({
        where: { id: instance.id }
      })
    );
  });

  app.post("/integrations/n8n/:integrationInstanceId/probe", async (request, reply) => {
    assertCsrf(request);
    await requireAuth(request);
    const params = z.object({ integrationInstanceId: z.string().uuid() }).parse(request.params);

    const capabilities = await probeN8nInstance({
      prisma: services.prisma,
      n8nConnector: services.n8nConnector,
      integrationInstanceId: params.integrationInstanceId
    });

    return reply.send(capabilities);
  });
}
