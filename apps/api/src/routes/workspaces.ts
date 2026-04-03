import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { assertCsrf, requireAuth } from "../auth.js";
import type { AppServices } from "../types.js";
import { requireWorkspaceRole } from "../services/workspace-service.js";

export async function registerWorkspaceRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.get("/workspaces", async (request, reply) => {
    const user = await requireAuth(request);
    const memberships = await services.prisma.workspaceMembership.findMany({
      where: { userId: user.id },
      include: { workspace: true }
    });

    return reply.send(
      memberships.map((membership) => ({
        id: membership.workspace.id,
        name: membership.workspace.name,
        slug: membership.workspace.slug,
        role: membership.role
      }))
    );
  });

  app.post("/workspaces", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const payload = z.object({ name: z.string().min(2), slug: z.string().min(2) }).parse(request.body);

    const workspace = await services.prisma.workspace.create({
      data: {
        name: payload.name,
        slug: payload.slug
      }
    });

    await services.prisma.workspaceMembership.create({
      data: {
        workspaceId: workspace.id,
        userId: user.id,
        role: "owner"
      }
    });

    return reply.send(workspace);
  });

  app.get("/workspaces/:workspaceId/projects", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid() }).parse(request.params);

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: params.workspaceId,
      userId: user.id
    });

    return reply.send(
      await services.prisma.project.findMany({
        where: { workspaceId: params.workspaceId },
        orderBy: { createdAt: "desc" }
      })
    );
  });

  app.post("/workspaces/:workspaceId/projects", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid() }).parse(request.params);
    const payload = z.object({ name: z.string().min(2), description: z.string().optional() }).parse(request.body);

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: params.workspaceId,
      userId: user.id,
      minimumRole: "member"
    });

    return reply.send(
      await services.prisma.project.create({
        data: {
          workspaceId: params.workspaceId,
          name: payload.name,
          description: payload.description
        }
      })
    );
  });

  app.patch("/workspaces/:workspaceId/projects/:projectId", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid(), projectId: z.string().uuid() }).parse(request.params);
    const payload = z.object({ name: z.string().min(2).optional(), description: z.string().optional() }).parse(request.body);

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: params.workspaceId,
      userId: user.id,
      minimumRole: "member"
    });

    return reply.send(
      await services.prisma.project.update({
        where: { id: params.projectId },
        data: payload
      })
    );
  });

  app.delete("/workspaces/:workspaceId/projects/:projectId", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid(), projectId: z.string().uuid() }).parse(request.params);

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: params.workspaceId,
      userId: user.id,
      minimumRole: "admin"
    });

    return reply.send(
      await services.prisma.project.delete({
        where: { id: params.projectId }
      })
    );
  });
}
