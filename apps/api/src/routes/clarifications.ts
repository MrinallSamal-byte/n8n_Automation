import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { assertCsrf, requireAuth } from "../auth.js";
import type { AppServices } from "../types.js";
import { requireWorkspaceRole } from "../services/workspace-service.js";

export async function registerClarificationRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.get("/workspaces/:workspaceId/clarifications", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid() }).parse(request.params);
    await requireWorkspaceRole({ prisma: services.prisma, workspaceId: params.workspaceId, userId: user.id });

    return reply.send(
      await services.prisma.clarificationRequest.findMany({
        where: {
          workspaceId: params.workspaceId,
          status: "open"
        },
        include: {
          answers: true
        },
        orderBy: { createdAt: "desc" }
      })
    );
  });

  app.post("/clarifications/:clarificationRequestId/answer", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ clarificationRequestId: z.string().uuid() }).parse(request.params);
    const payload = z.object({ answer: z.string().min(1) }).parse(request.body);

    const clarification = await services.prisma.clarificationRequest.findUniqueOrThrow({
      where: { id: params.clarificationRequestId }
    });

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: clarification.workspaceId,
      userId: user.id,
      minimumRole: "member"
    });

    const answer = await services.prisma.clarificationAnswer.create({
      data: {
        clarificationRequestId: clarification.id,
        answeredByUserId: user.id,
        answer: payload.answer
      }
    });

    await services.prisma.clarificationRequest.update({
      where: { id: clarification.id },
      data: {
        status: "answered",
        answeredAt: new Date()
      }
    });

    return reply.send(answer);
  });
}
