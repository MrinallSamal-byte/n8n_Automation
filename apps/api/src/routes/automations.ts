import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { automationIntentInputSchema } from "@automation-platform/shared";
import { assertCsrf, requireAuth } from "../auth.js";
import type { AppServices } from "../types.js";
import {
  cloneAutomation,
  createAutomationFromIntent,
  createAutomationLink,
  createAutomationVersion,
  deleteAutomationLink,
  getAutomationDependencyGraph,
  publishWorkflowVersion
} from "../services/automation-service.js";
import { requireWorkspaceRole } from "../services/workspace-service.js";

export async function registerAutomationRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.post("/automations/intent", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const payload = automationIntentInputSchema.parse(request.body);

    const result = await createAutomationFromIntent({
      prisma: services.prisma,
      orchestrator: services.orchestrator,
      s3: services.s3,
      storageBucket: services.env.STORAGE_BUCKET,
      workspaceId: payload.workspaceId,
      userId: user.id,
      automationIntent: payload,
      logger: services.logger
    });

    return reply.send(result);
  });

  app.get("/workspaces/:workspaceId/projects/:projectId/automations", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid(), projectId: z.string().uuid() }).parse(request.params);
    await requireWorkspaceRole({ prisma: services.prisma, workspaceId: params.workspaceId, userId: user.id });

    return reply.send(
      await services.prisma.automationSpec.findMany({
        where: {
          workspaceId: params.workspaceId,
          projectId: params.projectId
        },
        include: {
          currentVersion: true
        },
        orderBy: { updatedAt: "desc" }
      })
    );
  });

  app.get("/automations/:automationSpecId/preview", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ automationSpecId: z.string().uuid() }).parse(request.params);

    const automation = await services.prisma.automationSpec.findUniqueOrThrow({
      where: { id: params.automationSpecId },
      include: {
        currentVersion: {
          include: {
            blueprint: {
              include: {
                nodes: true,
                edges: true
              }
            }
          }
        }
      }
    });

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: automation.workspaceId,
      userId: user.id
    });

    return reply.send(automation);
  });

  app.post("/automations/:automationSpecId/version", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ automationSpecId: z.string().uuid() }).parse(request.params);
    const payload = z.object({ workspaceId: z.string().uuid(), label: z.string().min(1) }).parse(request.body);

    const version = await createAutomationVersion({
      prisma: services.prisma,
      workspaceId: payload.workspaceId,
      userId: user.id,
      automationSpecId: params.automationSpecId,
      label: payload.label
    });

    return reply.send(version);
  });

  app.post("/automations/:automationSpecId/publish", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ automationSpecId: z.string().uuid() }).parse(request.params);
    const payload = z.object({ workspaceId: z.string().uuid(), versionId: z.string().uuid() }).parse(request.body);

    const version = await publishWorkflowVersion({
      prisma: services.prisma,
      workspaceId: payload.workspaceId,
      userId: user.id,
      automationSpecId: params.automationSpecId,
      versionId: payload.versionId
    });

    return reply.send(version);
  });

  app.post("/automations/:automationSpecId/clone", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ automationSpecId: z.string().uuid() }).parse(request.params);
    const payload = z.object({ workspaceId: z.string().uuid(), mode: z.enum(["clone", "fork"]).default("clone") }).parse(request.body);

    return reply.send(
      await cloneAutomation({
        prisma: services.prisma,
        workspaceId: payload.workspaceId,
        userId: user.id,
        automationSpecId: params.automationSpecId,
        mode: payload.mode
      })
    );
  });

  app.post("/automations/links", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const payload = z.object({ workspaceId: z.string().uuid(), link: z.any() }).parse(request.body);

    return reply.send(
      await createAutomationLink({
        prisma: services.prisma,
        workspaceId: payload.workspaceId,
        userId: user.id,
        payload: payload.link
      })
    );
  });

  app.delete("/automations/links/:linkId", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ linkId: z.string().uuid() }).parse(request.params);
    const query = z.object({ workspaceId: z.string().uuid() }).parse(request.query);

    return reply.send(
      await deleteAutomationLink({
        prisma: services.prisma,
        workspaceId: query.workspaceId,
        userId: user.id,
        linkId: params.linkId
      })
    );
  });

  app.get("/automations/:automationSpecId/dependency-graph", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ automationSpecId: z.string().uuid() }).parse(request.params);
    const query = z.object({ workspaceId: z.string().uuid() }).parse(request.query);

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: query.workspaceId,
      userId: user.id
    });

    return reply.send(
      await getAutomationDependencyGraph({
        prisma: services.prisma,
        workspaceId: query.workspaceId,
        automationSpecId: params.automationSpecId
      })
    );
  });
}
