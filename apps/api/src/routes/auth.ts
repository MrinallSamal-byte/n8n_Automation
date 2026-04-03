import type { FastifyInstance } from "fastify";
import { authInputSchema } from "@automation-platform/shared";
import { clearSession, getCookieNames, hashPassword, issueSession, requireAuth, verifyPassword } from "../auth.js";
import type { AppServices } from "../types.js";

export async function registerAuthRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.post("/auth/register", async (request, reply) => {
    const payload = authInputSchema.parse(request.body);
    const existing = await services.prisma.user.findUnique({
      where: { email: payload.email }
    });

    if (existing) {
      return reply.conflict("User already exists");
    }

    const user = await services.prisma.user.create({
      data: {
        email: payload.email,
        name: payload.name ?? payload.email.split("@")[0],
        passwordHash: await hashPassword(payload.password)
      }
    });

    const { csrfToken } = await issueSession(request, reply, user, services);
    return reply.send({
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      },
      csrfToken
    });
  });

  app.post("/auth/login", async (request, reply) => {
    const payload = authInputSchema.omit({ name: true }).parse(request.body);
    const user = await services.prisma.user.findUnique({
      where: { email: payload.email }
    });

    if (!user || !(await verifyPassword(payload.password, user.passwordHash))) {
      return reply.unauthorized("Invalid credentials");
    }

    const { csrfToken } = await issueSession(request, reply, user, services);
    return reply.send({
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      },
      csrfToken
    });
  });

  app.post("/auth/logout", async (_request, reply) => {
    await clearSession(reply);
    return reply.send({ ok: true });
  });

  app.get("/auth/me", async (request, reply) => {
    const user = await requireAuth(request);
    const memberships = await services.prisma.workspaceMembership.findMany({
      where: { userId: user.id },
      include: {
        workspace: true
      }
    });

    return reply.send({
      user,
      workspaces: memberships.map((membership) => ({
        id: membership.workspace.id,
        name: membership.workspace.name,
        slug: membership.workspace.slug,
        role: membership.role
      }))
    });
  });

  app.get("/auth/csrf", async (_request, reply) => {
    return reply.send({
      cookieName: getCookieNames().csrf
    });
  });
}
