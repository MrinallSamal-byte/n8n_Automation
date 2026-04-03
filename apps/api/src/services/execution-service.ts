import type { Queue } from "bullmq";
import type { PrismaClient, WorkspaceRole } from "@automation-platform/db";
import { ExecutionStatus } from "@automation-platform/db";
import { QUEUES } from "@automation-platform/shared";
import { requireWorkspaceRole } from "./workspace-service.js";

export async function startExecution(input: {
  prisma: PrismaClient;
  queue: Queue;
  workspaceId: string;
  projectId: string;
  automationSpecId: string;
  automationVersionId: string;
  userId: string;
  dryRun: boolean;
  payload?: Record<string, unknown>;
}) {
  await requireWorkspaceRole({
    prisma: input.prisma,
    workspaceId: input.workspaceId,
    userId: input.userId,
    minimumRole: "member" as WorkspaceRole
  });

  const execution = await input.prisma.execution.create({
    data: {
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      automationSpecId: input.automationSpecId,
      automationVersionId: input.automationVersionId,
      requestedByUserId: input.userId,
      status: ExecutionStatus.queued,
      dryRun: input.dryRun,
      runtimeMode: "native",
      input: (input.payload ?? {}) as never,
      idempotencyKey: crypto.randomUUID()
    }
  });

  await input.queue.add(
    QUEUES.execution,
    {
      executionId: execution.id
    },
    {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 1_000
      },
      removeOnComplete: 1000,
      removeOnFail: 1000
    }
  );

  return execution;
}

export async function cancelExecution(input: {
  prisma: PrismaClient;
  workspaceId: string;
  userId: string;
  executionId: string;
}) {
  await requireWorkspaceRole({
    prisma: input.prisma,
    workspaceId: input.workspaceId,
    userId: input.userId,
    minimumRole: "member" as WorkspaceRole
  });

  return input.prisma.execution.update({
    where: { id: input.executionId },
    data: {
      status: ExecutionStatus.cancelled,
      completedAt: new Date()
    }
  });
}
