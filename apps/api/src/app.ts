import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import sensible from "@fastify/sensible";
import rateLimit from "@fastify/rate-limit";
import { AppError } from "@automation-platform/shared";
import { apiEnv } from "./env.js";
import { registerRoutes } from "./routes/index.js";
import { buildServices } from "./services/context.js";
import type { AppServices } from "./types.js";

export async function buildApp(services: AppServices = buildServices()) {
  const app = Fastify({
    logger: true
  });

  await app.register(sensible);
  await app.register(cookie);
  await app.register(cors, {
    origin: [apiEnv.APP_ORIGIN, apiEnv.INTERNAL_WEB_BASE_URL],
    credentials: true
  });
  await app.register(jwt, {
    secret: apiEnv.SESSION_SECRET,
    cookie: {
      cookieName: "automation_session",
      signed: false
    }
  });
  await app.register(rateLimit, {
    max: 250,
    timeWindow: "1 minute"
  });

  app.decorate("services", services);

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: error.code,
        message: error.message,
        details: error.details
      });
    }

    if ("statusCode" in error && typeof error.statusCode === "number") {
      return reply.status(error.statusCode).send({
        error: (error as { code?: string }).code ?? "REQUEST_ERROR",
        message: error.message
      });
    }

    app.log.error(error);
    return reply.status(500).send({
      error: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred"
    });
  });

  await registerRoutes(app, services);

  return app;
}
