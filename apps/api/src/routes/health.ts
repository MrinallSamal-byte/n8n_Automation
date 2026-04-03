import type { FastifyInstance } from "fastify";
import type { AppServices } from "../types.js";

export async function registerHealthRoutes(app: FastifyInstance<any, any, any, any>, services: AppServices) {
  app.get("/health/live", async () => ({
    status: "ok",
    service: "api"
  }));

  app.get("/health/ready", async (_request, reply) => {
    const dbCheck = await services.prisma.$queryRaw`SELECT 1`;
    const redisClient = await services.queues.execution.client;
    const redisOk = await redisClient.ping();

    return reply.send({
      status: "ready",
      database: Array.isArray(dbCheck) ? "ok" : "ok",
      redis: redisOk
    });
  });
}
