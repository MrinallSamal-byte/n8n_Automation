import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { S3Client } from "@aws-sdk/client-s3";
import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import { z } from "zod";
import { AgentModelRouter } from "@automation-platform/agents";
import { prisma } from "@automation-platform/db";
import { N8nConnector } from "@automation-platform/integrations";
import { McpRegistry } from "@automation-platform/mcp";
import { AppError, QUEUES, createLogger } from "@automation-platform/shared";
import { WorkflowRuntime } from "@automation-platform/workflow-engine";
import { workerEnv } from "./env.js";

const logger = createLogger("worker");
const redis = new Redis(workerEnv.REDIS_URL, {
  maxRetriesPerRequest: null
});
const modelRouter = new AgentModelRouter({
  apiKey: workerEnv.OPENROUTER_API_KEY,
  baseUrl: workerEnv.OPENROUTER_BASE_URL,
  budgetUsd: workerEnv.DEFAULT_AGENT_BUDGET_USD
});
const n8nConnector = new N8nConnector();
const mcpRegistry = new McpRegistry();
const s3 = new S3Client({
  region: workerEnv.STORAGE_REGION,
  endpoint: workerEnv.STORAGE_ENDPOINT,
  credentials: {
    accessKeyId: workerEnv.STORAGE_ACCESS_KEY_ID,
    secretAccessKey: workerEnv.STORAGE_SECRET_ACCESS_KEY
  }
});

const genericSchema = z.object({
  result: z.any().optional(),
  summary: z.string().optional()
});

function validateOutboundUrl(url: string) {
  const host = new URL(url).hostname;
  const allowlist = workerEnv.OUTBOUND_HTTP_ALLOWLIST.split(",").map((item) => item.trim()).filter(Boolean);
  if (allowlist.length > 0 && !allowlist.includes(host)) {
    throw new AppError(`Outbound host ${host} is not allowlisted`, 403, "OUTBOUND_BLOCKED");
  }
}

async function appendExecutionStep(input: {
  executionId: string;
  nodeId: string;
  status: string;
  summary: string;
  output?: unknown;
}) {
  const execution = await prisma.execution.findUniqueOrThrow({
    where: { id: input.executionId }
  });

  await prisma.executionStep.upsert({
    where: {
      executionId_stepKey: {
        executionId: input.executionId,
        stepKey: input.nodeId
      }
    },
    update: {
      status: input.status as never,
      summary: input.summary,
      output: input.output as never,
      completedAt: ["succeeded", "failed", "cancelled", "waiting"].includes(input.status) ? new Date() : undefined
    },
    create: {
      executionId: input.executionId,
      nodeId: input.nodeId,
      stepKey: input.nodeId,
      status: input.status as never,
      summary: input.summary,
      output: input.output as never,
      startedAt: new Date(),
      completedAt: ["succeeded", "failed", "cancelled", "waiting"].includes(input.status) ? new Date() : undefined
    }
  });

  await prisma.execution.update({
    where: { id: execution.id },
    data: {
      stepCount: {
        increment: input.status === "running" ? 0 : 1
      }
    }
  });
}

async function processExecution(executionId: string) {
  const execution = await prisma.execution.findUniqueOrThrow({
    where: { id: executionId },
    include: {
      automationVersion: {
        include: {
          blueprint: {
            include: {
              nodes: true,
              edges: true
            }
          }
        }
      }
    }
  });

  if (!execution.automationVersion.blueprint) {
    throw new AppError("Execution version is missing a workflow blueprint", 500, "BLUEPRINT_MISSING");
  }

  await prisma.execution.update({
    where: { id: execution.id },
    data: {
      status: "running",
      startedAt: new Date()
    }
  });

  const runtime = new WorkflowRuntime();
  const blueprint = {
    name: execution.automationVersion.label,
    summary: String((execution.automationVersion.snapshot as Record<string, unknown>)?.summary ?? execution.automationVersion.label),
    runtimeMode: execution.automationVersion.runtimeMode,
    nodes: execution.automationVersion.blueprint.nodes.map((node) => ({
      id: node.nodeKey,
      type: node.type as never,
      name: node.name,
      config: (node.config as Record<string, unknown>) ?? {},
      position: {
        x: node.positionX,
        y: node.positionY
      }
    })),
    edges: execution.automationVersion.blueprint.edges.map((edge) => ({
      id: edge.edgeKey,
      sourceNodeId: edge.sourceNodeKey,
      targetNodeId: edge.targetNodeKey,
      label: edge.label ?? undefined,
      condition: edge.condition ?? undefined
    })),
    inputSchema: {},
    outputSchema: {}
  };

  const result = await runtime.execute({
    executionId: execution.id,
    blueprint,
    input: (execution.input as Record<string, unknown> | null) ?? {},
    dryRun: execution.dryRun,
    services: {
      llm: {
        run: async ({ task, context }) => {
          try {
            const response = await modelRouter.runStructured({
              agent: "executor",
              messages: [
                {
                  role: "system",
                  content: `You are the Executor Agent. Return concise JSON for ${task}.`
                },
                {
                  role: "user",
                  content: JSON.stringify(context)
                }
              ],
              schema: genericSchema,
              budgetTracker: {
                usedUsd: 0,
                maxUsd: workerEnv.DEFAULT_AGENT_BUDGET_USD
              }
            });
            await prisma.modelUsage.create({
              data: {
                workspaceId: execution.workspaceId,
                executionId: execution.id,
                provider: response.usage.provider,
                model: response.usage.model,
                promptTokens: response.usage.promptTokens,
                completionTokens: response.usage.completionTokens,
                totalTokens: response.usage.totalTokens,
                estimatedCostUsd: response.usage.estimatedCostUsd,
                fallbackDepth: response.usage.fallbackDepth
              }
            });
            return response.output;
          } catch (error) {
            logger.warn({ error }, "LLM fallback failed, returning heuristic result");
            return {
              result: context.input ?? {},
              summary: "LLM execution fell back to heuristic passthrough."
            };
          }
        }
      },
      http: {
        request: async ({ url, method, headers, body, dryRun }) => {
          validateOutboundUrl(url);
          if (dryRun) {
            return {
              dryRun: true,
              url,
              method
            };
          }

          const response = await fetch(url, {
            method: method ?? "POST",
            headers: {
              "content-type": "application/json",
              ...(headers ?? {})
            },
            body: JSON.stringify(body ?? {})
          });
          return {
            status: response.status,
            body: await response.text()
          };
        }
      },
      approvals: {
        request: async ({ executionId: localExecutionId, node, payload }) => {
          const approval = await prisma.approval.create({
            data: {
              workspaceId: execution.workspaceId,
              executionId: localExecutionId,
              automationVersionId: execution.automationVersionId,
              title: node.name,
              summary: `Approval required for ${node.name}`,
              dangerous: true,
              actionPayload: payload as never
            }
          });

          return {
            approvalId: approval.id
          };
        }
      },
      mcp: {
        callTool: async ({ serverKey, toolName, args, dryRun }) => {
          if (dryRun) {
            return {
              dryRun: true,
              serverKey,
              toolName,
              args
            };
          }

          const url = String(args.serverUrl ?? "");
          validateOutboundUrl(url);
          return mcpRegistry.callTool(
            {
              key: serverKey,
              workspaceId: execution.workspaceId,
              url,
              allowedHosts: workerEnv.OUTBOUND_HTTP_ALLOWLIST.split(",").map((item) => item.trim()).filter(Boolean)
            },
            {
              name: toolName,
              arguments: args
            },
            async (event) => {
              await prisma.auditLog.create({
                data: {
                  workspaceId: execution.workspaceId,
                  action: "mcp.call",
                  entityType: "execution",
                  entityId: execution.id,
                  summary: `${toolName} via MCP`,
                  metadata: event as never
                }
              });
            }
          );
        }
      },
      integrations: {
        executeN8n: async ({ instanceId, action, payload, dryRun }) => {
          const instance = await prisma.integrationInstance.findUniqueOrThrow({
            where: { id: instanceId }
          });

          if (dryRun) {
            return {
              dryRun: true,
              action,
              instanceId
            };
          }

          const config = {
            id: instance.id,
            label: instance.label,
            baseUrl: instance.baseUrl ?? "",
            signInUrl: instance.signInUrl,
            mcpSettingsUrl: instance.mcpSettingsUrl,
            usersSettingsUrl: instance.usersSettingsUrl,
            webhookBaseUrl: instance.webhookBaseUrl,
            authMethod: instance.authMethod,
            capabilityFlags: (instance.capabilityFlags as Record<string, unknown> | null) ?? {}
          };

          return action === "sync"
            ? n8nConnector.syncWorkflow(config, payload)
            : n8nConnector.executeWebhook(config, String(payload.webhookPath ?? ""), payload);
        }
      },
      storage: {
        write: async ({ key, content, dryRun }) => {
          if (dryRun) {
            return {
              key,
              url: `dry-run://${key}`
            };
          }

          await s3.send(
            new PutObjectCommand({
              Bucket: workerEnv.STORAGE_BUCKET,
              Key: key,
              Body: JSON.stringify(content, null, 2),
              ContentType: "application/json"
            })
          );
          return {
            key,
            url: `${workerEnv.STORAGE_ENDPOINT}/${workerEnv.STORAGE_BUCKET}/${key}`
          };
        }
      },
      memory: {
        read: async ({ key, scope }) => {
          const item = await prisma.memoryItem.findFirst({
            where: {
              workspaceId: execution.workspaceId,
              scope,
              itemKey: key
            },
            orderBy: { createdAt: "desc" }
          });
          return item?.value ?? null;
        },
        write: async ({ key, scope, value }) => {
          await prisma.memoryItem.create({
            data: {
              workspaceId: execution.workspaceId,
              projectId: execution.projectId,
              automationSpecId: execution.automationSpecId,
              executionId: execution.id,
              scope,
              itemKey: key,
              value: value as never,
              summary: `Runtime memory for ${key}`,
              createdByAgent: "executor"
            }
          });
        }
      },
      notify: {
        sendEmail: async ({ to, subject, body, dryRun }) => {
          await prisma.notification.create({
            data: {
              workspaceId: execution.workspaceId,
              userId: execution.requestedByUserId,
              channel: "email",
              title: subject,
              body,
              status: dryRun ? "dry_run" : "queued",
              deliveryTarget: to
            }
          });
          return {
            dryRun,
            to,
            subject
          };
        },
        sendWebhook: async ({ url, body, dryRun }) => {
          validateOutboundUrl(url);
          if (dryRun) {
            return {
              dryRun: true,
              url
            };
          }
          const response = await fetch(url, {
            method: "POST",
            headers: {
              "content-type": "application/json"
            },
            body: JSON.stringify(body ?? {})
          });
          return {
            status: response.status
          };
        }
      },
      automations: {
        call: async ({ targetAutomationVersionId, payload, parentExecutionId, dryRun }) => {
          if (targetAutomationVersionId === execution.automationVersionId) {
            throw new AppError("Linked automations cannot call the same version recursively", 409, "AUTOMATION_RECURSION");
          }

          const childExecution = await prisma.execution.create({
            data: {
              workspaceId: execution.workspaceId,
              projectId: execution.projectId,
              automationSpecId: execution.automationSpecId,
              automationVersionId: targetAutomationVersionId,
              requestedByUserId: execution.requestedByUserId,
              parentExecutionId,
              rootExecutionId: execution.rootExecutionId ?? execution.id,
              status: "queued",
              dryRun,
              runtimeMode: execution.runtimeMode,
              input: payload as never,
              idempotencyKey: randomUUID()
            }
          });

          const queue = new Queue(QUEUES.execution, { connection: redis });
          await queue.add(QUEUES.execution, { executionId: childExecution.id });

          return {
            executionId: childExecution.id
          };
        }
      },
      data: {
        query: async ({ statement, dryRun }) => {
          if (!/^select/i.test(statement.trim())) {
            throw new AppError("Only SELECT queries are allowed through db.query", 400, "UNSAFE_DB_QUERY");
          }
          if (dryRun) {
            return {
              dryRun: true,
              statement
            };
          }
          return prisma.$queryRawUnsafe(statement);
        },
        insert: async ({ table, values, dryRun }) => {
          if (!["memory_items", "notifications", "audit_logs"].includes(table)) {
            throw new AppError(`Table ${table} is not allowlisted for db.insert`, 403, "DB_INSERT_BLOCKED");
          }
          return {
            dryRun,
            table,
            values
          };
        },
        update: async ({ table, where, values, dryRun }) => {
          if (!["notifications"].includes(table)) {
            throw new AppError(`Table ${table} is not allowlisted for db.update`, 403, "DB_UPDATE_BLOCKED");
          }
          return {
            dryRun,
            table,
            where,
            values
          };
        }
      },
      onSnapshot: async (snapshot) => {
        await prisma.execution.update({
          where: { id: snapshot.executionId },
          data: {
            trace: snapshot.state as never
          }
        });
      },
      onStepEvent: async (event) => {
        await appendExecutionStep({
          executionId: execution.id,
          nodeId: event.nodeId,
          status: event.status,
          summary: event.summary,
          output: event.output
        });
      },
      isCancelled: async (localExecutionId) => {
        const latest = await prisma.execution.findUniqueOrThrow({
          where: { id: localExecutionId }
        });
        return latest.status === "cancelled";
      }
    }
  });

  await prisma.execution.update({
    where: { id: execution.id },
    data: {
      status: result.status === "waiting" ? "waiting" : result.status === "failed" ? "failed" : result.status === "cancelled" ? "cancelled" : "succeeded",
      output: result.state as never,
      trace: result.state as never,
      completedAt: ["failed", "cancelled", "succeeded"].includes(result.status) ? new Date() : undefined
    }
  });

  if (result.status === "failed") {
    throw new AppError(result.summary, 500, "EXECUTION_FAILED", {
      failedNodeId: result.failedNodeId
    });
  }
}

const worker = new Worker(
  QUEUES.execution,
  async (job) => {
    await processExecution(String(job.data.executionId));
  },
  {
    connection: redis,
    concurrency: workerEnv.WORKER_CONCURRENCY
  }
);

worker.on("completed", (job) => {
  logger.info({ jobId: job.id }, "Execution job completed");
});

worker.on("failed", async (job, error) => {
  logger.error({ jobId: job?.id, error }, "Execution job failed");
  const executionId = job?.data.executionId;
  if (executionId) {
    await prisma.execution.update({
      where: { id: String(executionId) },
      data: {
        status: "failed",
        error: {
          message: error.message
        } as never,
        completedAt: new Date()
      }
    });
  }
});

process.on("SIGINT", async () => {
  await worker.close();
  await prisma.$disconnect();
  await redis.quit();
  process.exit(0);
});

logger.info("Worker started");
