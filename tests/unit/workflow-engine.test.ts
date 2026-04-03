import { WorkflowRuntime, assertNoAutomationLinkCycles } from "@automation-platform/workflow-engine";
import type { WorkflowBlueprint } from "@automation-platform/shared";

function createServices() {
  return {
    llm: { run: vi.fn(async () => ({ result: "ok" })) },
    http: { request: vi.fn(async () => ({ ok: true })) },
    approvals: { request: vi.fn(async () => ({ approvalId: "approval-1" })) },
    mcp: { callTool: vi.fn(async () => ({ ok: true })) },
    integrations: { executeN8n: vi.fn(async () => ({ ok: true })) },
    storage: { write: vi.fn(async () => ({ key: "artifact.json" })) },
    memory: {
      read: vi.fn(async () => null),
      write: vi.fn(async () => undefined)
    },
    notify: {
      sendEmail: vi.fn(async () => ({ ok: true })),
      sendWebhook: vi.fn(async () => ({ ok: true }))
    },
    automations: {
      call: vi.fn(async () => ({ executionId: "child-1" }))
    },
    data: {
      query: vi.fn(async () => []),
      insert: vi.fn(async () => ({ ok: true })),
      update: vi.fn(async () => ({ ok: true }))
    }
  };
}

describe("workflow engine", () => {
  it("executes a simple workflow end-to-end", async () => {
    const runtime = new WorkflowRuntime();
    const services = createServices();
    const blueprint: WorkflowBlueprint = {
      name: "Simple",
      summary: "Simple workflow",
      runtimeMode: "native",
      inputSchema: {},
      outputSchema: {},
      nodes: [
        { id: "trigger", type: "trigger.manual", name: "Trigger", config: {}, position: { x: 0, y: 0 } },
        { id: "plan", type: "llm.plan", name: "Plan", config: {}, position: { x: 1, y: 0 } },
        { id: "end", type: "end.success", name: "End", config: {}, position: { x: 2, y: 0 } }
      ],
      edges: [
        { id: "e1", sourceNodeId: "trigger", targetNodeId: "plan" },
        { id: "e2", sourceNodeId: "plan", targetNodeId: "end" }
      ]
    };

    const result = await runtime.execute({
      executionId: "exec-1",
      blueprint,
      services,
      dryRun: true
    });

    expect(result.status).toBe("succeeded");
    expect(result.completedNodeIds).toEqual(["trigger", "plan", "end"]);
    expect(services.llm.run).toHaveBeenCalled();
  });

  it("stops and waits on approval nodes", async () => {
    const runtime = new WorkflowRuntime();
    const result = await runtime.execute({
      executionId: "exec-2",
      dryRun: false,
      services: createServices(),
      blueprint: {
        name: "Approval",
        summary: "Needs approval",
        runtimeMode: "native",
        inputSchema: {},
        outputSchema: {},
        nodes: [
          { id: "trigger", type: "trigger.manual", name: "Trigger", config: {}, position: { x: 0, y: 0 } },
          { id: "approval", type: "approval.request", name: "Approval", config: {}, position: { x: 1, y: 0 } },
          { id: "end", type: "end.success", name: "End", config: {}, position: { x: 2, y: 0 } }
        ],
        edges: [
          { id: "e1", sourceNodeId: "trigger", targetNodeId: "approval" },
          { id: "e2", sourceNodeId: "approval", targetNodeId: "end" }
        ]
      }
    });

    expect(result.status).toBe("waiting");
    expect(result.failedNodeId).toBe("approval");
  });

  it("detects automation link cycles", () => {
    expect(() =>
      assertNoAutomationLinkCycles([
        { sourceVersionId: "a", targetVersionId: "b" },
        { sourceVersionId: "b", targetVersionId: "c" },
        { sourceVersionId: "c", targetVersionId: "a" }
      ])
    ).toThrow(/cycle/i);
  });
});

