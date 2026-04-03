import { AuthorizationError, NotFoundError } from "@automation-platform/shared";
import type { PrismaClient, WorkspaceRole } from "@automation-platform/db";

const roleWeight: Record<WorkspaceRole, number> = {
  viewer: 10,
  member: 20,
  admin: 30,
  owner: 40
};

export async function requireWorkspaceRole(input: {
  prisma: PrismaClient;
  workspaceId: string;
  userId: string;
  minimumRole?: WorkspaceRole;
}) {
  const membership = await input.prisma.workspaceMembership.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: input.workspaceId,
        userId: input.userId
      }
    }
  });

  if (!membership) {
    throw new NotFoundError("Workspace membership not found");
  }

  if (input.minimumRole && roleWeight[membership.role] < roleWeight[input.minimumRole]) {
    throw new AuthorizationError("Your workspace role is insufficient for this action");
  }

  return membership;
}

