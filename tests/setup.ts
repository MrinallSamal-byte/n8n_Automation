process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "info";
process.env.APP_NAME = "digitalocean-automation-platform";
process.env.DATABASE_URL = "https://example.com/db";
process.env.REDIS_URL = "https://example.com/redis";
process.env.OPENROUTER_API_KEY = "test-key";
process.env.SESSION_SECRET = "12345678901234567890123456789012";
process.env.SECRET_ENCRYPTION_KEY = "12345678901234567890123456789012";
process.env.STORAGE_BUCKET = "automation-bucket";
process.env.STORAGE_REGION = "nyc3";
process.env.STORAGE_ENDPOINT = "https://nyc3.digitaloceanspaces.com";
process.env.STORAGE_ACCESS_KEY_ID = "spaces-key";
process.env.STORAGE_SECRET_ACCESS_KEY = "spaces-secret";
process.env.OUTBOUND_HTTP_ALLOWLIST = "example.com,api.example.com,allowed.test";
process.env.APP_ORIGIN = "http://localhost:3000";
process.env.INTERNAL_WEB_BASE_URL = "http://localhost:3000";
process.env.OPENROUTER_BASE_URL = "https://openrouter.test/api/v1";
process.env.DEFAULT_AGENT_BUDGET_USD = "1";
process.env.API_PORT = "4000";
process.env.SESSION_TTL_HOURS = "12";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
