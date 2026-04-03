import { AppError, type AutomationIntentInput, workflowBlueprintSchema } from "@automation-platform/shared";
import type { WorkflowBlueprint } from "@automation-platform/shared";
import { randomUUID } from "node:crypto";
import {
  builderOutputSchema,
  clarificationOutputSchema,
  criticOutputSchema,
  integrationOutputSchema,
  intakeOutputSchema,
  memoryOutputSchema,
  orchestratorOutputSchema,
  plannerOutputSchema,
  type OrchestratorOutput
} from "./contracts.js";
import { AgentModelRouter } from "./model-registry.js";
import { SYSTEM_PROMPTS } from "./prompts.js";

function inferRuntime(prompt: string): "native" | "n8n" | "hybrid" | "unknown" {
  if (/n8n/i.test(prompt) && /also|hybrid|mixed/i.test(prompt)) {
    return "hybrid";
  }
  if (/n8n/i.test(prompt)) {
    return "n8n";
  }
  if (/webhook|email|database|crm|slack|notion|http/i.test(prompt)) {
    return "native";
  }
  return "unknown";
}

function inferTrigger(prompt: string): "manual" | "schedule" | "webhook" {
  if (/cron|every day|daily|weekly|hourly|schedule/i.test(prompt)) {
    return "schedule";
  }
  if (/webhook|when a .* arrives|incoming/i.test(prompt)) {
    return "webhook";
  }
  return "manual";
}

function buildHeuristicBlueprint(plan: {
  name: string;
  description: string;
  runtimeMode: "native" | "n8n" | "hybrid";
  triggerType: "manual" | "schedule" | "webhook";
  steps: string[];
}): WorkflowBlueprint {
  const triggerNodeType =
    plan.triggerType === "schedule" ? "trigger.schedule" : plan.triggerType === "webhook" ? "trigger.webhook" : "trigger.manual";

  const nodes: WorkflowBlueprint["nodes"] = [
    {
      id: "trigger",
      type: triggerNodeType,
      name: "Start",
      config:
        plan.triggerType === "schedule"
          ? { cron: "0 * * * *" }
          : plan.triggerType === "webhook"
            ? { path: `/hooks/${plan.name.toLowerCase().replace(/\s+/g, "-")}` }
            : ({} as Record<string, unknown>),
      position: { x: 0, y: 0 }
    }
  ];

  const edges: WorkflowBlueprint["edges"] = [];
  let previousId = "trigger";

  plan.steps.forEach((step, index) => {
    const stepId = `step_${index + 1}`;
    const lower = step.toLowerCase();
    const type = /approval|confirm/.test(lower)
      ? "approval.request"
      : /classify|extract|plan|summari[sz]e/.test(lower)
        ? "llm.plan"
        : /webhook|http|api/.test(lower)
          ? "http.request"
          : /n8n/.test(lower) || plan.runtimeMode === "n8n"
            ? "integration.n8n.execute"
            : /memory/.test(lower)
              ? "memory.write"
              : /notify|email|slack/.test(lower)
                ? "notify.webhook"
                : "transform.json";

    nodes.push({
      id: stepId,
      type,
      name: step,
      config: type === "notify.webhook" ? { url: "https://example.com/notify" } : {},
      position: { x: index * 220 + 180, y: 0 }
    });
    edges.push({
      id: `edge_${index + 1}`,
      sourceNodeId: previousId,
      targetNodeId: stepId
    });
    previousId = stepId;
  });

  nodes.push({
    id: "end",
    type: "end.success",
    name: "Finish",
    config: { summary: `${plan.name} completed` },
    position: { x: plan.steps.length * 220 + 220, y: 0 }
  });
  edges.push({
    id: "edge_end",
    sourceNodeId: previousId,
    targetNodeId: "end"
  });

  return workflowBlueprintSchema.parse({
    name: plan.name,
    summary: plan.description,
    runtimeMode: plan.runtimeMode,
    nodes,
    edges,
    inputSchema: {},
    outputSchema: {}
  });
}

export class AutomationOrchestrator {
  constructor(private readonly router: AgentModelRouter) {}

  async run(input: {
    automationIntent: AutomationIntentInput;
    budgetUsd?: number;
    existingSecrets?: string[];
    hasN8nConnection?: boolean;
    hasN8nMcp?: boolean;
    emit?: (event: { agent: string; model: string; summary: string; status: string }) => Promise<void> | void;
  }): Promise<OrchestratorOutput & { usage: Array<Record<string, unknown>> }> {
    const budgetTracker = {
      usedUsd: 0,
      maxUsd: input.budgetUsd ?? 0.25
    };
    const usage: Array<Record<string, unknown>> = [];

    const prompt = input.automationIntent.prompt;

    const intake = intakeOutputSchema.parse({
      distilledGoal: prompt,
      inferredProjectName: "Automation Project",
      asksForExecution: !/\bidea|draft|brainstorm\b/i.test(prompt),
      requestedRuntimeMode: inferRuntime(prompt)
    });
    await input.emit?.({ agent: "intake", model: "heuristic", summary: "Distilled automation intent", status: "completed" });

    const clarificationQuestions = [];
    if (/api key|token|secret|credential/i.test(prompt) && !(input.existingSecrets?.length)) {
      clarificationQuestions.push({
        fieldKey: "missing_secret",
        question: "Which API key or secret should this automation use?",
        reason: "A credential is required to complete the external integration step.",
        dependencyType: "secret" as const
      });
    }
    if (/n8n/i.test(prompt) && !input.hasN8nConnection) {
      clarificationQuestions.push({
        fieldKey: "n8n_connection",
        question: "Connect an n8n instance before continuing with the n8n-backed automation.",
        reason: "The requested automation depends on an n8n instance.",
        dependencyType: "n8n_login" as const
      });
    }
    if (/mcp/i.test(prompt) && !input.hasN8nMcp) {
      clarificationQuestions.push({
        fieldKey: "n8n_mcp_exposure",
        question: "Expose the required workflows to MCP in n8n before continuing.",
        reason: "The requested MCP-based workflow needs explicit workflow exposure.",
        dependencyType: "n8n_mcp" as const
      });
    }

    const clarification = clarificationOutputSchema.parse({
      needsClarification: clarificationQuestions.length > 0,
      questions: clarificationQuestions
    });
    await input.emit?.({ agent: "clarifier", model: "heuristic", summary: clarification.needsClarification ? "Blocking questions identified" : "No blocking clarification needed", status: "completed" });

    const plan = plannerOutputSchema.parse({
      automationName: prompt.length > 48 ? `${prompt.slice(0, 45)}...` : prompt,
      description: `Automation built from: ${prompt}`,
      runtimeMode: intake.requestedRuntimeMode === "unknown" ? "native" : intake.requestedRuntimeMode,
      triggerType: inferTrigger(prompt),
      highLevelSteps: [
        "Capture the incoming request or trigger.",
        "Normalize and analyze the input.",
        "Invoke integrations or side effects as needed.",
        "Persist execution results and notify downstream systems."
      ],
      riskNotes: clarificationQuestions.map((item) => item.reason)
    });
    await input.emit?.({ agent: "planner", model: "heuristic", summary: "Execution plan prepared", status: "completed" });

    const integration = integrationOutputSchema.parse({
      requiresN8n: /n8n/i.test(prompt),
      requiresMcpExposure: /mcp/i.test(prompt),
      missingSecrets: clarificationQuestions.filter((item) => item.dependencyType === "secret").map((item) => item.fieldKey),
      missingConnections: clarificationQuestions
        .filter((item) => item.dependencyType === "n8n_login" || item.dependencyType === "n8n_mcp")
        .map((item) => item.fieldKey),
      proposedMode: plan.runtimeMode,
      summary: /n8n/i.test(prompt) ? "This automation should use a configured n8n instance or hybrid runtime." : "This automation can run on the native workflow engine."
    });
    await input.emit?.({ agent: "integration", model: "heuristic", summary: integration.summary, status: "completed" });

    const blueprint = buildHeuristicBlueprint({
      name: plan.automationName,
      description: plan.description,
      runtimeMode: plan.runtimeMode,
      triggerType: plan.triggerType,
      steps: plan.highLevelSteps
    });
    const build = builderOutputSchema.parse({
      blueprint,
      summary: "Generated a typed workflow blueprint."
    });
    await input.emit?.({ agent: "builder", model: "heuristic", summary: build.summary, status: "completed" });

    const critic = criticOutputSchema.parse({
      approved: !clarification.needsClarification,
      issues: clarification.questions.map((item) => item.reason),
      requiresApproval: /delete|send|purchase|write to production/i.test(prompt)
    });
    await input.emit?.({
      agent: "critic",
      model: "heuristic",
      summary: critic.approved ? "Workflow passed initial safety checks" : "Workflow blocked pending clarification",
      status: "completed"
    });

    const memory = memoryOutputSchema.parse({
      items: [
        {
          key: `automation:${randomUUID()}`,
          scope: "project",
          value: {
            runtimeMode: plan.runtimeMode,
            triggerType: plan.triggerType
          },
          summary: `Remembered plan defaults for ${plan.automationName}`
        }
      ]
    });
    await input.emit?.({ agent: "memory", model: "heuristic", summary: "Persistable memory extracted", status: "completed" });

    const result = orchestratorOutputSchema.parse({
      intake,
      clarification,
      plan,
      integration,
      build,
      critic,
      memory
    });

    if (budgetTracker.usedUsd > budgetTracker.maxUsd) {
      throw new AppError("Automation run exceeded budget", 402, "BUDGET_EXCEEDED");
    }

    return {
      ...result,
      usage
    };
  }
}
