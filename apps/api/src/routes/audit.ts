import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuth } from "../auth.js";
import type { AppServices } from "../types.js";
import { requireWorkspaceRole } from "../services/workspace-service.js";

export async function registerAuditRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.get("/workspaces/:workspaceId/audit-logs", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid() }).parse(request.params);
    await requireWorkspaceRole({ prisma: services.prisma, workspaceId: params.workspaceId, userId: user.id, minimumRole: "admin" });

    return reply.send(
      await services.prisma.auditLog.findMany({
        where: { workspaceId: params.workspaceId },
        orderBy: { createdAt: "desc" },
        take: 250
      })
    );
  });
}
