import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { assertCsrf, requireAuth } from "../auth.js";
import type { AppServices } from "../types.js";
import { cancelExecution, startExecution } from "../services/execution-service.js";
import { requireWorkspaceRole } from "../services/workspace-service.js";

export async function registerExecutionRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.post("/executions/start", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const payload = z
      .object({
        workspaceId: z.string().uuid(),
        projectId: z.string().uuid(),
        automationSpecId: z.string().uuid(),
        automationVersionId: z.string().uuid(),
        dryRun: z.boolean().default(true),
        input: z.record(z.any()).optional()
      })
      .parse(request.body);

    return reply.send(
      await startExecution({
        prisma: services.prisma,
        queue: services.queues.execution,
        workspaceId: payload.workspaceId,
        projectId: payload.projectId,
        automationSpecId: payload.automationSpecId,
        automationVersionId: payload.automationVersionId,
        userId: user.id,
        dryRun: payload.dryRun,
        payload: payload.input
      })
    );
  });

  app.post("/executions/:executionId/cancel", async (request, reply) => {
    assertCsrf(request);
    const user = await requireAuth(request);
    const params = z.object({ executionId: z.string().uuid() }).parse(request.params);
    const payload = z.object({ workspaceId: z.string().uuid() }).parse(request.body);

    return reply.send(
      await cancelExecution({
        prisma: services.prisma,
        workspaceId: payload.workspaceId,
        userId: user.id,
        executionId: params.executionId
      })
    );
  });

  app.get("/executions/:executionId", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ executionId: z.string().uuid() }).parse(request.params);

    const execution = await services.prisma.execution.findUniqueOrThrow({
      where: { id: params.executionId },
      include: {
        steps: {
          orderBy: { createdAt: "asc" }
        },
        approvals: true
      }
    });

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: execution.workspaceId,
      userId: user.id
    });

    return reply.send(execution);
  });

  app.get("/executions/:executionId/stream", async (request, reply) => {
    const user = await requireAuth(request);
    const params = z.object({ executionId: z.string().uuid() }).parse(request.params);
    const execution = await services.prisma.execution.findUniqueOrThrow({
      where: { id: params.executionId }
    });

    await requireWorkspaceRole({
      prisma: services.prisma,
      workspaceId: execution.workspaceId,
      userId: user.id
    });

    reply.raw.setHeader("Content-Type", "text/event-stream");
    reply.raw.setHeader("Cache-Control", "no-cache");
    reply.raw.setHeader("Connection", "keep-alive");
    reply.raw.flushHeaders?.();

    let lastCount = 0;
    const sendUpdate = async () => {
      const latest = await services.prisma.execution.findUnique({
        where: { id: params.executionId },
        include: {
          steps: {
            orderBy: { createdAt: "asc" }
          }
        }
      });

      const slice = latest?.steps.slice(lastCount) ?? [];
      lastCount = latest?.steps.length ?? 0;

      for (const step of slice) {
        reply.raw.write(
          `data: ${JSON.stringify({
            timestamp: step.createdAt.toISOString(),
            agentName: "executor",
            modelName: "runtime",
            actionType: "status",
            status: step.status,
            summary: step.summary
          })}\n\n`
        );
      }

      if (latest && ["succeeded", "failed", "cancelled"].includes(latest.status)) {
        reply.raw.write(
          `data: ${JSON.stringify({
            timestamp: new Date().toISOString(),
            agentName: "executor",
            modelName: "runtime",
            actionType: "result",
            status: latest.status,
            summary: `Execution ${latest.status}`
          })}\n\n`
        );
        clearInterval(interval);
        reply.raw.end();
      }
    };

    const interval = setInterval(sendUpdate, 1000);
    request.raw.on("close", () => {
      clearInterval(interval);
    });

    await sendUpdate();
    return reply;
  });
}
