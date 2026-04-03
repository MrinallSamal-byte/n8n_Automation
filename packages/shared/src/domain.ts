import { z } from "zod";

export const workspaceRoleSchema = z.enum(["owner", "admin", "member", "viewer"]);
export const automationRuntimeModeSchema = z.enum(["native", "n8n", "hybrid"]);
export const approvalStatusSchema = z.enum(["pending", "approved", "rejected", "expired"]);
export const executionStatusSchema = z.enum(["queued", "running", "waiting", "succeeded", "failed", "cancelled"]);
export const integrationAuthMethodSchema = z.enum(["api_key", "oauth2", "session_token", "basic_auth", "none"]);
export const integrationStatusSchema = z.enum(["connected", "attention_required", "expired", "disabled", "disconnected"]);
export const agentNameSchema = z.enum([
  "intake",
  "clarifier",
  "planner",
  "integration",
  "builder",
  "critic",
  "executor",
  "memory"
]);
export const workflowNodeTypeSchema = z.enum([
  "trigger.manual",
  "trigger.schedule",
  "trigger.webhook",
  "input.collect",
  "llm.classify",
  "llm.extract",
  "llm.plan",
  "approval.request",
  "condition.if",
  "loop.each",
  "http.request",
  "db.query",
  "db.insert",
  "db.update",
  "mcp.tool",
  "integration.n8n.execute",
  "integration.n8n.sync",
  "transform.json",
  "transform.template",
  "notify.email",
  "notify.webhook",
  "storage.write",
  "memory.read",
  "memory.write",
  "wait.delay",
  "call.automation",
  "end.success",
  "end.failure"
]);

export const authInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2).optional()
});

export const automationIntentInputSchema = z.object({
  workspaceId: z.string().uuid(),
  projectId: z.string().uuid(),
  prompt: z.string().min(10),
  dryRun: z.boolean().default(true),
  runtimeMode: automationRuntimeModeSchema.default("native"),
  preferredIntegrationInstanceId: z.string().uuid().optional(),
  parentAutomationId: z.string().uuid().optional()
});

export const clarificationRequestSchema = z.object({
  automationSpecId: z.string().uuid(),
  question: z.string().min(1),
  fieldKey: z.string().min(1),
  urgency: z.enum(["blocking", "optional"]).default("blocking")
});

export const clarificationAnswerSchema = z.object({
  clarificationRequestId: z.string().uuid(),
  answer: z.string().min(1)
});

export const n8nIntegrationInstanceInputSchema = z.object({
  workspaceId: z.string().uuid(),
  label: z.string().min(2),
  baseUrl: z.string().url(),
  signInUrl: z.string().url(),
  webhookBaseUrl: z.string().url(),
  mcpSettingsUrl: z.string().url().optional(),
  usersSettingsUrl: z.string().url().optional(),
  authMethod: integrationAuthMethodSchema,
  credentialRef: z.string().uuid().optional()
});

export const workflowNodeSchema = z.object({
  id: z.string().min(1),
  type: workflowNodeTypeSchema,
  name: z.string().min(1),
  config: z.record(z.any()).default({}),
  position: z.object({
    x: z.number().default(0),
    y: z.number().default(0)
  })
});

export const workflowEdgeSchema = z.object({
  id: z.string().min(1),
  sourceNodeId: z.string().min(1),
  targetNodeId: z.string().min(1),
  label: z.string().optional(),
  condition: z.string().optional()
});

export const workflowBlueprintSchema = z.object({
  id: z.string().uuid().optional(),
  automationSpecId: z.string().uuid().optional(),
  name: z.string().min(1),
  summary: z.string().min(1),
  runtimeMode: automationRuntimeModeSchema,
  nodes: z.array(workflowNodeSchema).min(1),
  edges: z.array(workflowEdgeSchema),
  inputSchema: z.record(z.any()).default({}),
  outputSchema: z.record(z.any()).default({})
});

export const linkAutomationInputSchema = z.object({
  sourceAutomationVersionId: z.string().uuid(),
  targetAutomationVersionId: z.string().uuid(),
  mode: z.enum(["webhook", "schedule_dependency", "parent_child", "subworkflow", "shared_memory", "shared_credentials"]),
  config: z.record(z.any()).default({})
});

export const approvalRequestInputSchema = z.object({
  executionId: z.string().uuid().optional(),
  automationVersionId: z.string().uuid().optional(),
  stepKey: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  dangerous: z.boolean().default(false),
  actionPayload: z.record(z.any()).default({})
});

export const streamEventSchema = z.object({
  timestamp: z.string(),
  agentName: agentNameSchema,
  modelName: z.string(),
  actionType: z.enum(["thinking", "clarification", "tool_call", "approval", "status", "result"]),
  status: z.enum(["started", "running", "waiting", "completed", "failed"]),
  summary: z.string(),
  payload: z.record(z.any()).optional()
});

export const modelRegistryConfigSchema = z.object({
  planner: z.array(z.string()).default(["qwen/qwen3.6-plus:free", "arcee-ai/trinity-large-preview:free", "openrouter/free"]),
  critic: z.array(z.string()).default(["stepfun/step-3.5-flash:free", "qwen/qwen3.6-plus:free", "openrouter/free"]),
  executor: z.array(z.string()).default(["qwen/qwen3.6-plus:free", "stepfun/step-3.5-flash:free", "openrouter/free"]),
  memory: z.array(z.string()).default(["arcee-ai/trinity-large-preview:free", "qwen/qwen3.6-plus:free", "openrouter/free"])
});

export type AutomationIntentInput = z.infer<typeof automationIntentInputSchema>;
export type WorkflowBlueprint = z.infer<typeof workflowBlueprintSchema>;
export type WorkflowNode = z.infer<typeof workflowNodeSchema>;
export type WorkflowEdge = z.infer<typeof workflowEdgeSchema>;
export type StreamEvent = z.infer<typeof streamEventSchema>;
export type LinkAutomationInput = z.infer<typeof linkAutomationInputSchema>;

