import type { WorkflowNode } from "@automation-platform/shared";
import { ValidationError } from "@automation-platform/shared";
import { createIdempotencyKey, getByPath, setByPath, sleep } from "./utils.js";
import type { NodeExecutionResult, WorkflowExecutionOptions, WorkflowExecutionResult } from "./types.js";
import { validateBlueprint } from "./validation.js";

function evaluateCondition(state: Record<string, unknown>, config: Record<string, unknown>) {
  const left = getByPath(state, String(config.leftPath ?? ""));
  const right = config.rightValue;
  const operator = config.operator ?? "eq";

  switch (operator) {
    case "eq":
      return left === right;
    case "neq":
      return left !== right;
    case "includes":
      return Array.isArray(left) ? left.includes(right) : String(left ?? "").includes(String(right ?? ""));
    case "truthy":
      return Boolean(left);
    default:
      throw new ValidationError(`Unsupported condition operator: ${String(operator)}`);
  }
}

function renderTemplate(template: string, state: Record<string, unknown>) {
  return template.replace(/\{\{([^}]+)\}\}/g, (_, token) => String(getByPath(state, token.trim()) ?? ""));
}

export class WorkflowRuntime {
  async execute(options: WorkflowExecutionOptions): Promise<WorkflowExecutionResult> {
    const blueprint = validateBlueprint(options.blueprint);
    const services = options.services;
    const dryRun = options.dryRun ?? true;
    const maxSteps = options.maxSteps ?? 50;
    const maxLoops = options.maxLoops ?? 25;
    const state: Record<string, unknown> = {
      input: options.input ?? {},
      outputs: {}
    };

    const outgoing = new Map<string, string[]>();
    const incomingCount = new Map<string, number>();

    for (const node of blueprint.nodes) {
      outgoing.set(node.id, []);
      incomingCount.set(node.id, 0);
    }

    for (const edge of blueprint.edges) {
      outgoing.set(edge.sourceNodeId, [...(outgoing.get(edge.sourceNodeId) ?? []), edge.targetNodeId]);
      incomingCount.set(edge.targetNodeId, (incomingCount.get(edge.targetNodeId) ?? 0) + 1);
    }

    const queue = blueprint.nodes.filter((node) => node.type.startsWith("trigger.") || incomingCount.get(node.id) === 0).map((node) => node.id);
    const completedNodeIds: string[] = [];
    const loopCounts = new Map<string, number>();

    while (queue.length > 0) {
      if (completedNodeIds.length >= maxSteps) {
        return {
          status: "failed",
          state,
          completedNodeIds,
          summary: `Workflow exceeded the configured step limit of ${maxSteps}`
        };
      }

      const nodeId = queue.shift()!;
      const node = blueprint.nodes.find((item) => item.id === nodeId);
      if (!node) {
        throw new ValidationError(`Missing node ${nodeId}`);
      }

      if ((await services.isCancelled?.(options.executionId)) === true) {
        return {
          status: "cancelled",
          state,
          completedNodeIds,
          summary: "Execution was cancelled"
        };
      }

      const loopCount = (loopCounts.get(nodeId) ?? 0) + 1;
      loopCounts.set(nodeId, loopCount);
      if (loopCount > maxLoops) {
        return {
          status: "failed",
          state,
          completedNodeIds,
          failedNodeId: nodeId,
          summary: `Loop protection stopped node ${nodeId} after ${maxLoops} iterations`
        };
      }

      await services.onStepEvent?.({ nodeId, status: "running", summary: `Running ${node.name}` });
      let result: NodeExecutionResult;
      try {
        result = await this.executeNode({
          node,
          executionId: options.executionId,
          state,
          dryRun,
          services
        });
      } catch (error) {
        result = {
          status: "failed",
          summary: error instanceof Error ? error.message : `Execution failed in ${node.name}`
        };
      }

      setByPath(state.outputs as Record<string, unknown>, node.id, result.output);
      completedNodeIds.push(node.id);

      await services.onSnapshot?.({
        executionId: options.executionId,
        nodeId,
        status: result.status,
        state,
        summary: result.summary
      });

      await services.onStepEvent?.({ nodeId, status: result.status, summary: result.summary, output: result.output });

      if (result.status === "failed") {
        return {
          status: "failed",
          state,
          completedNodeIds,
          failedNodeId: node.id,
          summary: result.summary
        };
      }

      if (result.status === "waiting") {
        return {
          status: "waiting",
          state,
          completedNodeIds,
          failedNodeId: node.id,
          summary: result.summary
        };
      }

      if (node.type.startsWith("end.")) {
        return {
          status: result.status === "cancelled" ? "cancelled" : "succeeded",
          state,
          completedNodeIds,
          summary: result.summary
        };
      }

      for (const nextNodeId of result.nextNodeIds ?? outgoing.get(node.id) ?? []) {
        queue.push(nextNodeId);
      }
    }

    return {
      status: "succeeded",
      state,
      completedNodeIds,
      summary: "Workflow completed"
    };
  }

  private async executeNode(input: {
    executionId: string;
    node: WorkflowNode;
    state: Record<string, unknown>;
    dryRun: boolean;
    services: WorkflowExecutionOptions["services"];
  }): Promise<NodeExecutionResult> {
    const { node, state, dryRun, services, executionId } = input;
    const config = node.config ?? {};

    switch (node.type) {
      case "trigger.manual":
      case "trigger.schedule":
      case "trigger.webhook":
        return {
          status: "succeeded",
          output: state.input,
          summary: `${node.name} accepted input`
        };
      case "input.collect": {
        const requiredFields = Array.isArray(config.requiredFields) ? config.requiredFields.map(String) : [];
        const missing = requiredFields.filter((field) => getByPath(state, `input.${field}`) == null);
        if (missing.length > 0) {
          return {
            status: "waiting",
            output: { missingFields: missing },
            summary: `Waiting for required input: ${missing.join(", ")}`,
            waitForClarification: true
          };
        }
        return {
          status: "succeeded",
          output: state.input,
          summary: "Collected all required inputs"
        };
      }
      case "llm.classify":
      case "llm.extract":
      case "llm.plan": {
        const output = await services.llm.run({
          task: `${node.type}:${node.name}`,
          schema: typeof config.schema === "object" && config.schema ? (config.schema as Record<string, unknown>) : undefined,
          context: state,
          dryRun
        });
        return {
          status: "succeeded",
          output,
          summary: `${node.name} completed`
        };
      }
      case "approval.request": {
        const approval = await services.approvals.request({
          executionId,
          node,
          payload: config
        });
        return {
          status: "waiting",
          output: approval,
          summary: `${node.name} is waiting for approval`,
          waitForApproval: true
        };
      }
      case "condition.if": {
        const result = evaluateCondition(state, config as Record<string, unknown>);
        const nextNodeIds = result
          ? (Array.isArray(config.trueNodeIds) ? config.trueNodeIds.map(String) : undefined)
          : (Array.isArray(config.falseNodeIds) ? config.falseNodeIds.map(String) : undefined);
        return {
          status: "succeeded",
          output: { result },
          nextNodeIds,
          summary: `${node.name} evaluated to ${result}`
        };
      }
      case "loop.each": {
        const items = getByPath(state, String(config.itemsPath ?? ""));
        if (!Array.isArray(items)) {
          return {
            status: "failed",
            summary: `${node.name} expected an array at ${String(config.itemsPath ?? "")}`
          };
        }
        const maxItems = Number(config.maxItems ?? 25);
        const selectedItems = items.slice(0, maxItems);
        setByPath(state, `loops.${node.id}`, selectedItems);
        return {
          status: "succeeded",
          output: { count: selectedItems.length },
          summary: `${node.name} prepared ${selectedItems.length} items`
        };
      }
      case "http.request": {
        const output = await services.http.request({
          url: String(config.url),
          method: config.method ? String(config.method) : "POST",
          headers: (config.headers as Record<string, string> | undefined) ?? undefined,
          body: config.body ?? state,
          dryRun
        });
        return {
          status: "succeeded",
          output,
          summary: `${node.name} completed HTTP request`
        };
      }
      case "db.query":
        return {
          status: "succeeded",
          output: await services.data.query({
            statement: String(config.statement),
            params: Array.isArray(config.params) ? config.params : undefined,
            dryRun
          }),
          summary: `${node.name} queried the database`
        };
      case "db.insert":
        return {
          status: "succeeded",
          output: await services.data.insert({
            table: String(config.table),
            values: (config.values as Record<string, unknown>) ?? {},
            dryRun
          }),
          summary: `${node.name} inserted database records`
        };
      case "db.update":
        return {
          status: "succeeded",
          output: await services.data.update({
            table: String(config.table),
            where: (config.where as Record<string, unknown>) ?? {},
            values: (config.values as Record<string, unknown>) ?? {},
            dryRun
          }),
          summary: `${node.name} updated database records`
        };
      case "mcp.tool":
        return {
          status: "succeeded",
          output: await services.mcp.callTool({
            serverKey: String(config.serverKey),
            toolName: String(config.toolName),
            args: (config.args as Record<string, unknown>) ?? {},
            dryRun
          }),
          summary: `${node.name} invoked MCP tool ${String(config.toolName)}`
        };
      case "integration.n8n.execute":
      case "integration.n8n.sync":
        return {
          status: "succeeded",
          output: await services.integrations.executeN8n({
            instanceId: String(config.instanceId),
            action: node.type.endsWith(".sync") ? "sync" : "execute",
            payload: (config.payload as Record<string, unknown>) ?? {},
            dryRun
          }),
          summary: `${node.name} used the configured n8n instance`
        };
      case "transform.json":
        return {
          status: "succeeded",
          output: config.template ?? state,
          summary: `${node.name} transformed JSON payload`
        };
      case "transform.template":
        return {
          status: "succeeded",
          output: renderTemplate(String(config.template ?? ""), state),
          summary: `${node.name} rendered a template`
        };
      case "notify.email":
        return {
          status: "succeeded",
          output: await services.notify.sendEmail({
            to: String(config.to),
            subject: String(config.subject),
            body: renderTemplate(String(config.body ?? ""), state),
            dryRun
          }),
          summary: `${node.name} sent email notification`
        };
      case "notify.webhook":
        return {
          status: "succeeded",
          output: await services.notify.sendWebhook({
            url: String(config.url),
            body: config.body ?? state,
            dryRun
          }),
          summary: `${node.name} sent webhook notification`
        };
      case "storage.write":
        return {
          status: "succeeded",
          output: await services.storage.write({
            key: String(config.key ?? createIdempotencyKey(executionId, node.id)),
            content: config.content ?? state,
            dryRun
          }),
          summary: `${node.name} wrote an artifact`
        };
      case "memory.read":
        return {
          status: "succeeded",
          output: await services.memory.read({
            key: String(config.key),
            scope: String(config.scope ?? "workflow")
          }),
          summary: `${node.name} read memory`
        };
      case "memory.write":
        await services.memory.write({
          key: String(config.key),
          scope: String(config.scope ?? "workflow"),
          value: config.value ?? state
        });
        return {
          status: "succeeded",
          output: { ok: true },
          summary: `${node.name} wrote memory`
        };
      case "wait.delay":
        await sleep(Number(config.ms ?? 1000));
        return {
          status: "succeeded",
          output: { delayedMs: Number(config.ms ?? 1000) },
          summary: `${node.name} completed delay`
        };
      case "call.automation":
        return {
          status: "succeeded",
          output: await services.automations.call({
            targetAutomationVersionId: String(config.targetAutomationVersionId),
            payload: (config.payload as Record<string, unknown>) ?? {},
            parentExecutionId: executionId,
            dryRun
          }),
          summary: `${node.name} invoked linked automation`
        };
      case "end.success":
        return {
          status: "succeeded",
          output: state,
          summary: config.summary ? String(config.summary) : `${node.name} completed successfully`
        };
      case "end.failure":
        return {
          status: "failed",
          output: state,
          summary: config.summary ? String(config.summary) : `${node.name} ended in failure`
        };
      default:
        return {
          status: "failed",
          summary: `Unsupported workflow node type ${node.type}`
        };
    }
  }
}
