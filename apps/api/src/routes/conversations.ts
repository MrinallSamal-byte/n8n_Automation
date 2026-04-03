import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { assertCsrf, requireAuth } from "../auth.js";
import type { AppServices } from "../types.js";
import { requireWorkspaceRole } from "../services/workspace-service.js";

export async function registerConversationRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.get("/workspaces/:workspaceId/conversations", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid() }).parse(request.params);

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: params.workspaceId,
      userId: user.id
    });

    return reply.send(
      await services.prisma.conversation.findMany({
        where: { workspaceId: params.workspaceId, userId: user.id },
        orderBy: { updatedAt: "desc" }
      })
    );
  });

  app.post("/conversations", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const payload = z
      .object({
        workspaceId: z.string().uuid(),
        projectId: z.string().uuid(),
        title: z.string().min(2)
      })
      .parse(request.body);

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: payload.workspaceId,
      userId: user.id,
      minimumRole: "member"
    });

    return reply.send(
      await services.prisma.conversation.create({
        data: {
          workspaceId: payload.workspaceId,
          projectId: payload.projectId,
          userId: user.id,
          title: payload.title
        }
      })
    );
  });

  app.get("/conversations/:conversationId/messages", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ conversationId: z.string().uuid() }).parse(request.params);
    const conversation = await services.prisma.conversation.findUniqueOrThrow({
      where: { id: params.conversationId }
    });

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: conversation.workspaceId,
      userId: user.id
    });

    return reply.send(
      await services.prisma.userMessage.findMany({
        where: { conversationId: params.conversationId },
        orderBy: { createdAt: "asc" }
      })
    );
  });

  app.post("/conversations/:conversationId/messages", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ conversationId: z.string().uuid() }).parse(request.params);
    const payload = z.object({ content: z.string().min(1) }).parse(request.body);
    const conversation = await services.prisma.conversation.findUniqueOrThrow({
      where: { id: params.conversationId }
    });

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: conversation.workspaceId,
      userId: user.id,
      minimumRole: "member"
    });

    return reply.send(
      await services.prisma.userMessage.create({
        data: {
          conversationId: params.conversationId,
          userId: user.id,
          role: "user",
          content: payload.content
        }
      })
    );
  });
}
