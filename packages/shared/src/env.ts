import { z } from "zod";

export function loadEnv<T extends z.ZodRawShape>(shape: T, source: Record<string, string | undefined> = process.env) {
  return z.object(shape).parse(source);
}

export const baseServerEnvSchema = {
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  APP_NAME: z.string().default("digitalocean-automation-platform"),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  OPENROUTER_API_KEY: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  SECRET_ENCRYPTION_KEY: z.string().min(32),
  STORAGE_BUCKET: z.string().min(1),
  STORAGE_REGION: z.string().min(1),
  STORAGE_ENDPOINT: z.string().url(),
  STORAGE_ACCESS_KEY_ID: z.string().min(1),
  STORAGE_SECRET_ACCESS_KEY: z.string().min(1),
  OUTBOUND_HTTP_ALLOWLIST: z.string().default(""),
  APP_ORIGIN: z.string().url(),
  INTERNAL_API_BASE_URL: z.string().url().optional(),
  OPENROUTER_BASE_URL: z.string().url().default("https://openrouter.ai/api/v1"),
  DEFAULT_AGENT_BUDGET_USD: z.coerce.number().positive().default(0.25)
};

export type BaseServerEnv = z.infer<z.ZodObject<typeof baseServerEnvSchema>>;

