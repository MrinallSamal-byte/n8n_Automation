import { z } from "zod";
import { baseServerEnvSchema, loadEnv } from "@automation-platform/shared";

export const apiEnv = loadEnv({
  ...baseServerEnvSchema,
  API_PORT: z.coerce.number().default(4000),
  COOKIE_DOMAIN: z.string().optional(),
  SESSION_TTL_HOURS: z.coerce.number().default(12),
  INTERNAL_WEB_BASE_URL: z.string().url().default("http://localhost:3000"),
  DEFAULT_WORKSPACE_QUOTA: z.coerce.number().default(1000)
});

export type ApiEnv = typeof apiEnv;

