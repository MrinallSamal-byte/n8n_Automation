import pino from "pino";

const redactedPaths = [
  "req.headers.authorization",
  "authorization",
  "*.secret",
  "*.token",
  "*.password",
  "*.apiKey",
  "*.cookie",
  "*.cookies",
  "*.clientSecret"
];

export function createLogger(name: string, level = process.env.LOG_LEVEL ?? "info") {
  return pino({
    name,
    level,
    redact: {
      paths: redactedPaths,
      censor: "[REDACTED]"
    }
  });
}

export function redactString(value: string) {
  if (!value) {
    return value;
  }

  return value
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/[A-Za-z0-9]{20,}/g, (token) => (token.length > 24 ? `${token.slice(0, 4)}...[REDACTED]` : "[REDACTED]"));
}

export function redactObject<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (key, currentValue) => {
      if (typeof currentValue === "string" && /(secret|token|password|authorization|cookie|key)/i.test(key)) {
        return "[REDACTED]";
      }
      return currentValue;
    })
  ) as T;
}

