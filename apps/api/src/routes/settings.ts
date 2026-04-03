import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { assertCsrf, requireAuth } from "../auth.js";
import type { AppServices } from "../types.js";
import { requireWorkspaceRole } from "../services/workspace-service.js";

export async function registerSettingsRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.get("/workspaces/:workspaceId/settings/models", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid() }).parse(request.params);
    await requireWorkspaceRole({ prisma: services.prisma, workspaceId: params.workspaceId, userId: user.id });

    const workspace = await services.prisma.workspace.findUniqueOrThrow({
      where: { id: params.workspaceId }
    });

    return reply.send({
      workspaceId: workspace.id,
      modelRegistry: (workspace.guardrailConfig as Record<string, unknown> | null)?.modelRegistry ?? {
        planner: services.modelRouter.getModelChain("planner"),
        critic: services.modelRouter.getModelChain("critic"),
        executor: services.modelRouter.getModelChain("executor")
      }
    });
  });

  app.put("/workspaces/:workspaceId/settings/models", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ workspaceId: z.string().uuid() }).parse(request.params);
    const payload = z
      .object({
        planner: z.array(z.string()),
        critic: z.array(z.string()),
        executor: z.array(z.string()),
        memory: z.array(z.string()).optional()
      })
      .parse(request.body);

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: params.workspaceId,
      userId: user.id,
      minimumRole: "admin"
    });

    const workspace = await services.prisma.workspace.findUniqueOrThrow({
      where: { id: params.workspaceId }
    });

    return reply.send(
      await services.prisma.workspace.update({
        where: { id: params.workspaceId },
        data: {
          guardrailConfig: {
            ...((workspace.guardrailConfig as Record<string, unknown> | null) ?? {}),
            modelRegistry: payload
          }
        }
      })
    );
  });
}
