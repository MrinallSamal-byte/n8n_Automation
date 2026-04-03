import type { WorkflowBlueprint, WorkflowNode } from "@automation-platform/shared";

export type RuntimeAction =
  | "queued"
  | "running"
  | "waiting"
  | "succeeded"
  | "failed"
  | "cancelled";

export interface NodeExecutionResult {
  status: RuntimeAction;
  output?: unknown;
  summary: string;
  waitForApproval?: boolean;
  waitForClarification?: boolean;
  nextNodeIds?: string[];
}

export interface RuntimeSnapshot {
  executionId: string;
  nodeId: string;
  status: RuntimeAction;
  state: Record<string, unknown>;
  summary: string;
}

export interface RuntimeServices {
  llm: {
    run: (input: {
      task: string;
      schema?: Record<string, unknown>;
      context: Record<string, unknown>;
      dryRun: boolean;
    }) => Promise<unknown>;
  };
  http: {
    request: (input: {
      url: string;
      method?: string;
      headers?: Record<string, string>;
      body?: unknown;
      dryRun: boolean;
    }) => Promise<unknown>;
  };
  approvals: {
    request: (input: { executionId: string; node: WorkflowNode; payload: unknown }) => Promise<{ approvalId: string }>;
  };
  mcp: {
    callTool: (input: { serverKey: string; toolName: string; args: Record<string, unknown>; dryRun: boolean }) => Promise<unknown>;
  };
  integrations: {
    executeN8n: (input: {
      instanceId: string;
      action: "execute" | "sync";
      payload: Record<string, unknown>;
      dryRun: boolean;
    }) => Promise<unknown>;
  };
  storage: {
    write: (input: { key: string; content: unknown; dryRun: boolean }) => Promise<{ key: string; url?: string }>;
  };
  memory: {
    read: (input: { key: string; scope: string }) => Promise<unknown>;
    write: (input: { key: string; scope: string; value: unknown }) => Promise<void>;
  };
  notify: {
    sendEmail: (input: { to: string; subject: string; body: string; dryRun: boolean }) => Promise<unknown>;
    sendWebhook: (input: { url: string; body: unknown; dryRun: boolean }) => Promise<unknown>;
  };
  automations: {
    call: (input: {
      targetAutomationVersionId: string;
      payload: Record<string, unknown>;
      parentExecutionId: string;
      dryRun: boolean;
    }) => Promise<unknown>;
  };
  data: {
    query: (input: { statement: string; params?: unknown[]; dryRun: boolean }) => Promise<unknown>;
    insert: (input: { table: string; values: Record<string, unknown>; dryRun: boolean }) => Promise<unknown>;
    update: (input: { table: string; where: Record<string, unknown>; values: Record<string, unknown>; dryRun: boolean }) => Promise<unknown>;
  };
  onSnapshot?: (snapshot: RuntimeSnapshot) => Promise<void> | void;
  onStepEvent?: (event: { nodeId: string; status: RuntimeAction; summary: string; output?: unknown }) => Promise<void> | void;
  isCancelled?: (executionId: string) => Promise<boolean>;
}

export interface WorkflowExecutionOptions {
  executionId: string;
  blueprint: WorkflowBlueprint;
  input?: Record<string, unknown>;
  dryRun?: boolean;
  maxSteps?: number;
  maxLoops?: number;
  services: RuntimeServices;
}

export interface WorkflowExecutionResult {
  status: RuntimeAction;
  state: Record<string, unknown>;
  completedNodeIds: string[];
  failedNodeId?: string;
  summary: string;
}

