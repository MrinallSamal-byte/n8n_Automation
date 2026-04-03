import { z } from "zod";
import { baseServerEnvSchema, loadEnv } from "@automation-platform/shared";

export const workerEnv = loadEnv({
  ...baseServerEnvSchema,
  WORKER_CONCURRENCY: z.coerce.number().default(5)
});

