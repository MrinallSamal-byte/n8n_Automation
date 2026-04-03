import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ApprovalStatus } from "@automation-platform/db";
import { assertCsrf, requireAuth } from "../auth.js";
import type { AppServices } from "../types.js";
import { requireWorkspaceRole } from "../services/workspace-service.js";

export async function registerApprovalRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.get("/workspaces/:workspaceId/approvals", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid() }).parse(request.params);
    await requireWorkspaceRole({ prisma: services.prisma, workspaceId: params.workspaceId, userId: user.id });

    return reply.send(
      await services.prisma.approval.findMany({
        where: {
          workspaceId: params.workspaceId
        },
        orderBy: { createdAt: "desc" }
      })
    );
  });

  app.post("/approvals/:approvalId/respond", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ approvalId: z.string().uuid() }).parse(request.params);
    const payload = z.object({ status: z.enum(["approved", "rejected"]), responsePayload: z.record(z.any()).optional() }).parse(request.body);

    const approval = await services.prisma.approval.findUniqueOrThrow({
      where: { id: params.approvalId }
    });

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: approval.workspaceId,
      userId: user.id,
      minimumRole: "member"
    });

    return reply.send(
      await services.prisma.approval.update({
        where: { id: approval.id },
        data: {
          status: payload.status === "approved" ? ApprovalStatus.approved : ApprovalStatus.rejected,
          reviewedByUserId: user.id,
          responsePayload: payload.responsePayload
        }
      })
    );
  });
}
