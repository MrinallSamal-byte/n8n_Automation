import { AppError } from "@automation-platform/shared";
import { z } from "zod";
import { OpenRouterClient, type OpenRouterMessage } from "./openrouter.js";

const agentKeySchema = z.enum(["intake", "clarifier", "planner", "integration", "builder", "critic", "executor", "memory"]);

export type AgentKey = z.infer<typeof agentKeySchema>;

export interface ModelUsageRecord {
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  fallbackDepth: number;
}

interface CircuitState {
  failures: number;
  openedUntil?: number;
}

export class AgentModelRouter {
  private client = new OpenRouterClient();
  private circuits = new Map<string, CircuitState>();

  constructor(
    private readonly config: {
      apiKey: string;
      baseUrl: string;
      modelAssignments?: Partial<Record<AgentKey, string[]>>;
      budgetUsd?: number;
    }
  ) {}

  getModelChain(agent: AgentKey) {
    const defaults: Record<AgentKey, string[]> = {
      intake: ["qwen/qwen3.6-plus:free", "arcee-ai/trinity-large-preview:free", "openrouter/free"],
      clarifier: ["stepfun/step-3.5-flash:free", "qwen/qwen3.6-plus:free", "openrouter/free"],
      planner: ["qwen/qwen3.6-plus:free", "arcee-ai/trinity-large-preview:free", "openrouter/free"],
      integration: ["qwen/qwen3.6-plus:free", "stepfun/step-3.5-flash:free", "openrouter/free"],
      builder: ["qwen/qwen3.6-plus:free", "arcee-ai/trinity-large-preview:free", "openrouter/free"],
      critic: ["stepfun/step-3.5-flash:free", "qwen/qwen3.6-plus:free", "openrouter/free"],
      executor: ["qwen/qwen3.6-plus:free", "stepfun/step-3.5-flash:free", "openrouter/free"],
      memory: ["arcee-ai/trinity-large-preview:free", "qwen/qwen3.6-plus:free", "openrouter/free"]
    };

    return this.config.modelAssignments?.[agent] ?? defaults[agent];
  }

  async runStructured<T>(input: {
    agent: AgentKey;
    messages: OpenRouterMessage[];
    schema: z.ZodType<T>;
    budgetTracker: { usedUsd: number; maxUsd: number };
  }): Promise<{ model: string; output: T; usage: ModelUsageRecord }> {
    const chain = this.getModelChain(input.agent);
    let lastError: unknown;

    for (let index = 0; index < chain.length; index += 1) {
      const model = chain[index];
      if (this.isCircuitOpen(model)) {
        continue;
      }

      try {
        const result = await this.client.complete({
          apiKey: this.config.apiKey,
          baseUrl: this.config.baseUrl,
          model,
          messages: input.messages,
          responseSchema: input.schema
        });

        const estimatedCostUsd = Number((result.totalTokens / 1_000_000).toFixed(6));
        if (input.budgetTracker.usedUsd + estimatedCostUsd > input.budgetTracker.maxUsd) {
          throw new AppError(`Budget exceeded while using model ${model}`, 402, "BUDGET_EXCEEDED");
        }

        input.budgetTracker.usedUsd += estimatedCostUsd;
        this.markSuccess(model);

        return {
          model,
          output: result.output,
          usage: {
            provider: "openrouter",
            model,
            promptTokens: result.promptTokens,
            completionTokens: result.completionTokens,
            totalTokens: result.totalTokens,
            estimatedCostUsd,
            fallbackDepth: index
          }
        };
      } catch (error) {
        lastError = error;
        this.markFailure(model);
      }
    }

    throw new AppError("All OpenRouter fallback models failed", 502, "MODEL_CHAIN_FAILED", lastError);
  }

  private isCircuitOpen(model: string) {
    const circuit = this.circuits.get(model);
    return Boolean(circuit?.openedUntil && circuit.openedUntil > Date.now());
  }

  private markFailure(model: string) {
    const current = this.circuits.get(model) ?? { failures: 0 };
    const failures = current.failures + 1;
    this.circuits.set(model, {
      failures,
      openedUntil: failures >= 3 ? Date.now() + 60_000 : current.openedUntil
    });
  }

  private markSuccess(model: string) {
    this.circuits.delete(model);
  }
}

