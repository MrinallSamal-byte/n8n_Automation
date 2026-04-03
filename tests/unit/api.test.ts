import { buildApp } from "../../apps/api/src/app";

function createMockServices() {
  return {
    logger: {
      info: vi.fn(),
      error: vi.fn(),
      warn: vi.fn(),
      debug: vi.fn(),
      fatal: vi.fn(),
      trace: vi.fn(),
      child: vi.fn(() => createMockServices().logger)
    },
    env: {
      APP_ORIGIN: "http://localhost:3000",
      INTERNAL_WEB_BASE_URL: "http://localhost:3000",
      SESSION_TTL_HOURS: 12,
      SECRET_ENCRYPTION_KEY: "12345678901234567890123456789012",
      STORAGE_BUCKET: "bucket",
      STORAGE_REGION: "nyc3",
      STORAGE_ENDPOINT: "https://nyc3.digitaloceanspaces.com",
      OUTBOUND_HTTP_ALLOWLIST: "allowed.test"
    },
    prisma: {
      $queryRaw: vi.fn(async () => [{ "?column?": 1 }]),
      workspaceMembership: { findMany: vi.fn(async () => []) },
      user: { findUnique: vi.fn(async () => null), create: vi.fn() },
      workspace: { findUniqueOrThrow: vi.fn(), create: vi.fn(), update: vi.fn() },
      project: { findMany: vi.fn(async () => []), create: vi.fn() },
      integration: { findMany: vi.fn(async () => []), findUniqueOrThrow: vi.fn() },
      integrationInstance: { findMany: vi.fn(async () => []), create: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() },
      automationSpec: { findMany: vi.fn(async () => []), findUniqueOrThrow: vi.fn() },
      execution: { findUniqueOrThrow: vi.fn(), findUnique: vi.fn() },
      approval: { findMany: vi.fn(async () => []), findUniqueOrThrow: vi.fn(), update: vi.fn() },
      auditLog: { findMany: vi.fn(async () => []) },
      clarificationRequest: { findMany: vi.fn(async () => []), findUniqueOrThrow: vi.fn() },
      clarificationAnswer: { create: vi.fn() },
      conversation: { findMany: vi.fn(async () => []), create: vi.fn(), findUniqueOrThrow: vi.fn() },
      userMessage: { findMany: vi.fn(async () => []), create: vi.fn() }
    },
    queues: {
      execution: { client: Promise.resolve({ ping: vi.fn(async () => "PONG") }) },
      publication: {}
    },
    orchestrator: {},
    modelRouter: {
      getModelChain: vi.fn(() => ["model-1", "model-2"])
    },
    n8nConnector: {},
    mcpRegistry: {},
    s3: {}
  } as any;
}

describe("api routes", () => {
  it("returns readiness state", async () => {
    const app = await buildApp(createMockServices());
    const response = await app.inject({
      method: "GET",
      url: "/health/ready"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: "ready",
      database: "ok",
      redis: "PONG"
    });
  });

  it("rejects invalid login credentials", async () => {
    const services = createMockServices();
    services.prisma.user.findUnique = vi.fn(async () => null);

    const app = await buildApp(services);
    const response = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: {
        email: "test@example.com",
        password: "invalid-password"
      }
    });

    expect(response.statusCode).toBe(401);
  });
});

