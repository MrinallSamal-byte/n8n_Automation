import { AgentModelRouter, AutomationOrchestrator } from "@automation-platform/agents";
import type { AutomationIntentInput } from "@automation-platform/shared";

describe("automation orchestrator", () => {
  it("creates blocking clarification for missing n8n connection", async () => {
    const router = new AgentModelRouter({
      apiKey: "test",
      baseUrl: "https://openrouter.test/api/v1"
    });
    const orchestrator = new AutomationOrchestrator(router);
    const intent: AutomationIntentInput = {
      workspaceId: "00000000-0000-0000-0000-000000000101",
      projectId: "00000000-0000-0000-0000-000000000001",
      prompt: "Use n8n to sync leads into my CRM",
      dryRun: true,
      runtimeMode: "n8n"
    };

    const result = await orchestrator.run({
      automationIntent: intent,
      hasN8nConnection: false
    });

    expect(result.integration.requiresN8n).toBe(true);
    expect(result.clarification.needsClarification).toBe(true);
    expect(result.clarification.questions.some((question) => question.dependencyType === "n8n_login")).toBe(true);
  });

  it("produces a typed workflow blueprint", async () => {
    const orchestrator = new AutomationOrchestrator(
      new AgentModelRouter({
        apiKey: "test",
        baseUrl: "https://openrouter.test/api/v1"
      })
    );

    const result = await orchestrator.run({
      automationIntent: {
        workspaceId: "00000000-0000-0000-0000-000000000101",
        projectId: "00000000-0000-0000-0000-000000000001",
        prompt: "When a webhook arrives, classify the payload and notify Slack",
        dryRun: true,
        runtimeMode: "native"
      }
    });

    expect(result.build.blueprint.nodes.length).toBeGreaterThan(2);
    expect(result.build.blueprint.nodes[0]?.type).toMatch(/^trigger\./);
  });
});

