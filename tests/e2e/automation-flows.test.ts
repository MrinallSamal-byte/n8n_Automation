import { AgentModelRouter, AutomationOrchestrator } from "@automation-platform/agents";
import { WorkflowRuntime, assertNoAutomationLinkCycles } from "@automation-platform/workflow-engine";

describe("e2e automation flows", () => {
  const router = new AgentModelRouter({
    apiKey: "test",
    baseUrl: "https://openrouter.test/api/v1"
  });
  const orchestrator = new AutomationOrchestrator(router);

  it("handles a simple automation with no external integration", async () => {
    const result = await orchestrator.run({
      automationIntent: {
        workspaceId: "00000000-0000-0000-0000-000000000101",
        projectId: "00000000-0000-0000-0000-000000000001",
        prompt: "When a webhook arrives, summarize the payload and store it in memory",
        dryRun: true,
        runtimeMode: "native"
      }
    });

    expect(result.clarification.needsClarification).toBe(false);
  });

  it("flags a clarification when input is incomplete", async () => {
    const result = await orchestrator.run({
      automationIntent: {
        workspaceId: "00000000-0000-0000-0000-000000000101",
        projectId: "00000000-0000-0000-0000-000000000001",
        prompt: "Use the CRM API key to post new leads",
        dryRun: true,
        runtimeMode: "native"
      },
      existingSecrets: []
    });

    expect(result.clarification.questions.some((question) => question.dependencyType === "secret")).toBe(true);
  });

  it("flags missing n8n login when n8n is required", async () => {
    const result = await orchestrator.run({
      automationIntent: {
        workspaceId: "00000000-0000-0000-0000-000000000101",
        projectId: "00000000-0000-0000-0000-000000000001",
        prompt: "Use n8n to sync contacts",
        dryRun: true,
        runtimeMode: "n8n"
      },
      hasN8nConnection: false
    });

    expect(result.clarification.questions.some((question) => question.dependencyType === "n8n_login")).toBe(true);
  });

  it("flags missing n8n MCP exposure when MCP is required", async () => {
    const result = await orchestrator.run({
      automationIntent: {
        workspaceId: "00000000-0000-0000-0000-000000000101",
        projectId: "00000000-0000-0000-0000-000000000001",
        prompt: "Use n8n MCP to expose a workflow and run it",
        dryRun: true,
        runtimeMode: "hybrid"
      },
      hasN8nConnection: true,
      hasN8nMcp: false
    });

    expect(result.clarification.questions.some((question) => question.dependencyType === "n8n_mcp")).toBe(true);
  });

  it("runs a generated workflow in dry-run mode", async () => {
    const orchestration = await orchestrator.run({
      automationIntent: {
        workspaceId: "00000000-0000-0000-0000-000000000101",
        projectId: "00000000-0000-0000-0000-000000000001",
        prompt: "Webhook intake and notify sales",
        dryRun: true,
        runtimeMode: "native"
      }
    });

    const runtime = new WorkflowRuntime();
    const result = await runtime.execute({
      executionId: "exec-e2e",
      blueprint: orchestration.build.blueprint,
      dryRun: true,
      services: {
        llm: { run: async () => ({ ok: true }) },
        http: { request: async () => ({ dryRun: true }) },
        approvals: { request: async () => ({ approvalId: "approval" }) },
        mcp: { callTool: async () => ({ ok: true }) },
        integrations: { executeN8n: async () => ({ ok: true }) },
        storage: { write: async () => ({ key: "artifact" }) },
        memory: { read: async () => null, write: async () => undefined },
        notify: { sendEmail: async () => ({ ok: true }), sendWebhook: async () => ({ ok: true }) },
        automations: { call: async () => ({ executionId: "child" }) },
        data: { query: async () => [], insert: async () => ({}), update: async () => ({}) }
      }
    });

    expect(result.status).toBe("succeeded");
  });

  it("blocks linked automation cycles", () => {
    expect(() =>
      assertNoAutomationLinkCycles([
        { sourceVersionId: "parent", targetVersionId: "child" },
        { sourceVersionId: "child", targetVersionId: "parent" }
      ])
    ).toThrow(/cycle/i);
  });

  it("fails safely when a tool call errors", async () => {
    const runtime = new WorkflowRuntime();
    const result = await runtime.execute({
      executionId: "exec-error",
      dryRun: false,
      blueprint: {
        name: "Tool error",
        summary: "Tool failure case",
        runtimeMode: "native",
        inputSchema: {},
        outputSchema: {},
        nodes: [
          { id: "trigger", type: "trigger.manual", name: "Trigger", config: {}, position: { x: 0, y: 0 } },
          { id: "http", type: "http.request", name: "HTTP", config: { url: "https://api.example.com" }, position: { x: 1, y: 0 } },
          { id: "end", type: "end.success", name: "End", config: {}, position: { x: 2, y: 0 } }
        ],
        edges: [
          { id: "e1", sourceNodeId: "trigger", targetNodeId: "http" },
          { id: "e2", sourceNodeId: "http", targetNodeId: "end" }
        ]
      },
      services: {
        llm: { run: async () => ({}) },
        http: { request: async () => { throw new Error("upstream failed"); } },
        approvals: { request: async () => ({ approvalId: "approval" }) },
        mcp: { callTool: async () => ({}) },
        integrations: { executeN8n: async () => ({}) },
        storage: { write: async () => ({ key: "artifact" }) },
        memory: { read: async () => null, write: async () => undefined },
        notify: { sendEmail: async () => ({}), sendWebhook: async () => ({}) },
        automations: { call: async () => ({}) },
        data: { query: async () => [], insert: async () => ({}), update: async () => ({}) }
      }
    });

    expect(result.status).toBe("failed");
  });
});
