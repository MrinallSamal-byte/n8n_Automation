import type { PrismaClient } from "@automation-platform/db";

export async function createAuditLog(input: {
  prisma: PrismaClient;
  workspaceId: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}) {
  return input.prisma.auditLog.create({
    data: {
      workspaceId: input.workspaceId,
      userId: input.userId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      metadata: input.metadata as never,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent
    }
  });
}
