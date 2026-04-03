import { AgentModelRouter } from "@automation-platform/agents";
import { z } from "zod";

describe("agent model router", () => {
  it("falls back to the secondary model after a failure", async () => {
    const router = new AgentModelRouter({
      apiKey: "test",
      baseUrl: "https://openrouter.test/api/v1",
      modelAssignments: {
        planner: ["model-primary", "model-secondary", "openrouter/free"]
      }
    });

    const complete = vi
      .fn()
      .mockRejectedValueOnce(new Error("primary failed"))
      .mockResolvedValueOnce({
        output: { ok: true },
        promptTokens: 10,
        completionTokens: 20,
        totalTokens: 30
      });

    (router as unknown as { client: { complete: typeof complete } }).client = { complete };

    const result = await router.runStructured({
      agent: "planner",
      messages: [
        { role: "system", content: "test" },
        { role: "user", content: "test" }
      ],
      schema: z.object({ ok: z.boolean() }),
      budgetTracker: {
        usedUsd: 0,
        maxUsd: 1
      }
    });

    expect(result.model).toBe("model-secondary");
    expect(result.usage.fallbackDepth).toBe(1);
  });
});

