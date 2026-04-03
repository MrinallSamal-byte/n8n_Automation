import { z } from "zod";
import { workflowBlueprintSchema } from "@automation-platform/shared";

export const intakeOutputSchema = z.object({
  distilledGoal: z.string().min(1),
  inferredProjectName: z.string().min(1),
  asksForExecution: z.boolean(),
  requestedRuntimeMode: z.enum(["native", "n8n", "hybrid", "unknown"])
});

export const clarificationOutputSchema = z.object({
  needsClarification: z.boolean(),
  questions: z.array(
    z.object({
      fieldKey: z.string(),
      question: z.string(),
      reason: z.string(),
      dependencyType: z.enum(["secret", "oauth", "n8n_login", "n8n_mcp", "input", "approval"])
    })
  )
});

export const plannerOutputSchema = z.object({
  automationName: z.string().min(1),
  description: z.string().min(1),
  runtimeMode: z.enum(["native", "n8n", "hybrid"]),
  triggerType: z.enum(["manual", "schedule", "webhook"]),
  highLevelSteps: z.array(z.string()).min(1),
  riskNotes: z.array(z.string()).default([])
});

export const integrationOutputSchema = z.object({
  requiresN8n: z.boolean(),
  requiresMcpExposure: z.boolean(),
  missingSecrets: z.array(z.string()).default([]),
  missingConnections: z.array(z.string()).default([]),
  proposedMode: z.enum(["native", "n8n", "hybrid"]),
  summary: z.string().min(1)
});

export const builderOutputSchema = z.object({
  blueprint: workflowBlueprintSchema,
  summary: z.string()
});

export const criticOutputSchema = z.object({
  approved: z.boolean(),
  issues: z.array(z.string()),
  requiresApproval: z.boolean().default(false)
});

export const memoryOutputSchema = z.object({
  items: z.array(
    z.object({
      key: z.string(),
      scope: z.string(),
      value: z.record(z.any()),
      summary: z.string()
    })
  )
});

export const orchestratorOutputSchema = z.object({
  intake: intakeOutputSchema,
  clarification: clarificationOutputSchema,
  plan: plannerOutputSchema,
  integration: integrationOutputSchema,
  build: builderOutputSchema,
  critic: criticOutputSchema,
  memory: memoryOutputSchema
});

export type OrchestratorOutput = z.infer<typeof orchestratorOutputSchema>;

