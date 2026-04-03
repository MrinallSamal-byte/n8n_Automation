import bcrypt from "bcryptjs";
import type { FastifyReply, FastifyRequest } from "fastify";
import { AuthorizationError } from "@automation-platform/shared";
import type { AppServices, AuthenticatedUser } from "./types.js";

const SESSION_COOKIE = "automation_session";
const CSRF_COOKIE = "automation_csrf";

export function getCookieNames() {
  return {
    session: SESSION_COOKIE,
    csrf: CSRF_COOKIE
  };
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function issueSession(
  request: FastifyRequest,
  reply: FastifyReply,
  user: AuthenticatedUser,
  services: AppServices
) {
  const token = await reply.jwtSign(
    {
      sub: user.id,
      email: user.email,
      name: user.name
    },
    {
      expiresIn: `${services.env.SESSION_TTL_HOURS}h`
    }
  );
  const csrfToken = crypto.randomUUID();

  reply
    .setCookie(SESSION_COOKIE, token, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production"
    })
    .setCookie(CSRF_COOKIE, csrfToken, {
      path: "/",
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production"
    });

  return { csrfToken };
}

export async function clearSession(reply: FastifyReply) {
  reply.clearCookie(SESSION_COOKIE, { path: "/" });
  reply.clearCookie(CSRF_COOKIE, { path: "/" });
}

export async function requireAuth(request: FastifyRequest): Promise<AuthenticatedUser> {
  await request.jwtVerify();
  const payload = request.user as { sub: string; email: string; name: string };

  if (!payload.sub || !payload.email) {
    throw new AuthorizationError("Invalid session");
  }

  return {
    id: payload.sub,
    email: payload.email,
    name: String(payload.name ?? "")
  };
}

export function assertCsrf(request: FastifyRequest) {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method.toUpperCase())) {
    const csrfCookie = request.cookies[CSRF_COOKIE];
    const csrfHeader = request.headers["x-csrf-token"];
    if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
      throw new AuthorizationError("Missing or invalid CSRF token");
    }
  }
}
