import { PutObjectCommand } from "@aws-sdk/client-s3";
import type { PrismaClient, WorkflowRuntimeMode, WorkspaceRole } from "@automation-platform/db";
import { AutomationOrchestrator } from "@automation-platform/agents";
import { assertNoAutomationLinkCycles } from "@automation-platform/workflow-engine";
import {
  ConflictError,
  linkAutomationInputSchema,
  type AutomationIntentInput,
  type WorkflowBlueprint
} from "@automation-platform/shared";
import type { S3Client } from "@aws-sdk/client-s3";
import type { Logger } from "pino";
import { createAuditLog } from "./audit-service.js";
import { requireWorkspaceRole } from "./workspace-service.js";

async function persistBlueprint(prisma: PrismaClient, automationSpecId: string, blueprint: WorkflowBlueprint) {
  const createdBlueprint = await prisma.workflowBlueprint.create({
    data: {
      automationSpecId,
      name: blueprint.name,
      summary: blueprint.summary,
      runtimeMode: blueprint.runtimeMode as WorkflowRuntimeMode,
      inputSchema: blueprint.inputSchema,
      outputSchema: blueprint.outputSchema,
      nodes: {
        create: blueprint.nodes.map((node) => ({
          nodeKey: node.id,
          type: node.type,
          name: node.name,
          config: node.config,
          positionX: node.position.x,
          positionY: node.position.y
        }))
      },
      edges: {
        create: blueprint.edges.map((edge) => ({
          edgeKey: edge.id,
          sourceNodeKey: edge.sourceNodeId,
          targetNodeKey: edge.targetNodeId,
          label: edge.label,
          condition: edge.condition
        }))
      }
    }
  });

  return createdBlueprint;
}

export async function createAutomationFromIntent(input: {
  prisma: PrismaClient;
  orchestrator: AutomationOrchestrator;
  s3: S3Client;
  storageBucket: string;
  workspaceId: string;
  userId: string;
  automationIntent: AutomationIntentInput;
  logger: Logger;
}) {
  await requireWorkspaceRole({
    prisma: input.prisma,
    workspaceId: input.workspaceId,
    userId: input.userId,
    minimumRole: "member" as WorkspaceRole
  });

  const conversation = await input.prisma.conversation.create({
    data: {
      workspaceId: input.workspaceId,
      projectId: input.automationIntent.projectId,
      userId: input.userId,
      title: input.automationIntent.prompt.slice(0, 96)
    }
  });

  await input.prisma.userMessage.create({
    data: {
      conversationId: conversation.id,
      userId: input.userId,
      role: "user",
      content: input.automationIntent.prompt
    }
  });

  const orchestration = await input.orchestrator.run({
    automationIntent: input.automationIntent,
    emit: async (event) => {
      input.logger.info({ event }, "agent event");
    }
  });

  const automationSpec = await input.prisma.automationSpec.create({
    data: {
      workspaceId: input.workspaceId,
      projectId: input.automationIntent.projectId,
      conversationId: conversation.id,
      createdByUserId: input.userId,
      name: orchestration.plan.automationName,
      description: orchestration.plan.description,
      sourcePrompt: input.automationIntent.prompt,
      runtimeMode: orchestration.plan.runtimeMode
    }
  });

  const createdBlueprint = await persistBlueprint(input.prisma, automationSpec.id, orchestration.build.blueprint);

  const version = await input.prisma.workflowVersion.create({
    data: {
      automationSpecId: automationSpec.id,
      blueprintId: createdBlueprint.id,
      createdByUserId: input.userId,
      versionNumber: 1,
      label: "v1",
      runtimeMode: orchestration.plan.runtimeMode,
      published: false,
      isDraft: true,
      status: orchestration.critic.approved ? "ready" : "blocked",
      snapshot: orchestration.build.blueprint
    }
  });

  await input.prisma.automationSpec.update({
    where: { id: automationSpec.id },
    data: {
      currentVersionId: version.id
    }
  });

  for (const question of orchestration.clarification.questions) {
    await input.prisma.clarificationRequest.create({
      data: {
        workspaceId: input.workspaceId,
        conversationId: conversation.id,
        automationSpecId: automationSpec.id,
        fieldKey: question.fieldKey,
        question: question.question,
        urgency: "blocking"
      }
    });
  }

  for (const item of orchestration.memory.items) {
    await input.prisma.memoryItem.create({
      data: {
        workspaceId: input.workspaceId,
        projectId: input.automationIntent.projectId,
        automationSpecId: automationSpec.id,
        scope: item.scope,
        itemKey: item.key,
        value: item.value,
        summary: item.summary,
        createdByAgent: "memory"
      }
    });
  }

  const artifactKey = `automations/${input.workspaceId}/${automationSpec.id}/versions/${version.versionNumber}.json`;
  await input.s3.send(
    new PutObjectCommand({
      Bucket: input.storageBucket,
      Key: artifactKey,
      Body: JSON.stringify(orchestration.build.blueprint, null, 2),
      ContentType: "application/json"
    })
  );

  await input.prisma.workflowVersion.update({
    where: { id: version.id },
    data: {
      artifactPath: artifactKey
    }
  });

  await createAuditLog({
    prisma: input.prisma,
    workspaceId: input.workspaceId,
    userId: input.userId,
    action: "automation.intent_submitted",
    entityType: "automation_spec",
    entityId: automationSpec.id,
    summary: `Created automation ${automationSpec.name}`,
    metadata: {
      versionId: version.id,
      needsClarification: orchestration.clarification.needsClarification
    }
  });

  return {
    automationSpec,
    version,
    blueprint: orchestration.build.blueprint,
    clarification: orchestration.clarification,
    critic: orchestration.critic
  };
}

export async function createAutomationVersion(input: {
  prisma: PrismaClient;
  workspaceId: string;
  userId: string;
  automationSpecId: string;
  label: string;
}) {
  await requireWorkspaceRole({
    prisma: input.prisma,
    workspaceId: input.workspaceId,
    userId: input.userId,
    minimumRole: "member" as WorkspaceRole
  });

  const automation = await input.prisma.automationSpec.findUniqueOrThrow({
    where: { id: input.automationSpecId },
    include: {
      currentVersion: true
    }
  });

  const latest = await input.prisma.workflowVersion.findFirstOrThrow({
    where: { automationSpecId: input.automationSpecId },
    orderBy: { versionNumber: "desc" }
  });

  return input.prisma.workflowVersion.create({
    data: {
      automationSpecId: automation.id,
      blueprintId: latest.blueprintId,
      createdByUserId: input.userId,
      versionNumber: latest.versionNumber + 1,
      label: input.label,
      runtimeMode: latest.runtimeMode,
      snapshot: latest.snapshot as never,
      status: "draft",
      isDraft: true
    }
  });
}

export async function cloneAutomation(input: {
  prisma: PrismaClient;
  workspaceId: string;
  userId: string;
  automationSpecId: string;
  mode: "clone" | "fork";
}) {
  const source = await input.prisma.automationSpec.findUniqueOrThrow({
    where: { id: input.automationSpecId },
    include: {
      currentVersion: true
    }
  });

  const latest = await input.prisma.workflowVersion.findFirstOrThrow({
    where: { automationSpecId: source.id },
    orderBy: { versionNumber: "desc" }
  });

  const duplicated = await input.prisma.automationSpec.create({
    data: {
      workspaceId: source.workspaceId,
      projectId: source.projectId,
      createdByUserId: input.userId,
      name: `${source.name} (${input.mode})`,
      description: source.description,
      sourcePrompt: source.sourcePrompt,
      runtimeMode: source.runtimeMode
    }
  });

  const newVersion = await input.prisma.workflowVersion.create({
    data: {
      automationSpecId: duplicated.id,
      blueprintId: latest.blueprintId,
      createdByUserId: input.userId,
      versionNumber: 1,
      label: "v1",
      runtimeMode: latest.runtimeMode,
      snapshot: latest.snapshot as never,
      isDraft: true,
      status: "draft"
    }
  });

  await input.prisma.automationSpec.update({
    where: { id: duplicated.id },
    data: {
      currentVersionId: newVersion.id
    }
  });

  return {
    automationSpec: duplicated,
    version: newVersion
  };
}

export async function publishWorkflowVersion(input: {
  prisma: PrismaClient;
  workspaceId: string;
  userId: string;
  automationSpecId: string;
  versionId: string;
}) {
  await requireWorkspaceRole({
    prisma: input.prisma,
    workspaceId: input.workspaceId,
    userId: input.userId,
    minimumRole: "admin" as WorkspaceRole
  });

  const version = await input.prisma.workflowVersion.update({
    where: { id: input.versionId },
    data: {
      published: true,
      isDraft: false,
      status: "published"
    }
  });

  await input.prisma.automationSpec.update({
    where: { id: input.automationSpecId },
    data: {
      currentVersionId: version.id
    }
  });

  return version;
}

export async function createAutomationLink(input: {
  prisma: PrismaClient;
  workspaceId: string;
  userId: string;
  payload: unknown;
}) {
  await requireWorkspaceRole({
    prisma: input.prisma,
    workspaceId: input.workspaceId,
    userId: input.userId,
    minimumRole: "member" as WorkspaceRole
  });

  const payload = linkAutomationInputSchema.parse(input.payload);
  const existingLinks = await input.prisma.automationLink.findMany({
    where: {
      workspaceId: input.workspaceId
    },
    select: {
      sourceVersionId: true,
      targetVersionId: true
    }
  });

  assertNoAutomationLinkCycles([
    ...existingLinks,
    {
      sourceVersionId: payload.sourceAutomationVersionId,
      targetVersionId: payload.targetAutomationVersionId
    }
  ]);

  return input.prisma.automationLink.create({
    data: {
      workspaceId: input.workspaceId,
      sourceVersionId: payload.sourceAutomationVersionId,
      targetVersionId: payload.targetAutomationVersionId,
      mode: payload.mode,
      config: payload.config
    }
  });
}

export async function deleteAutomationLink(input: {
  prisma: PrismaClient;
  workspaceId: string;
  userId: string;
  linkId: string;
}) {
  await requireWorkspaceRole({
    prisma: input.prisma,
    workspaceId: input.workspaceId,
    userId: input.userId,
    minimumRole: "member" as WorkspaceRole
  });

  return input.prisma.automationLink.delete({
    where: { id: input.linkId }
  });
}

export async function getAutomationDependencyGraph(input: {
  prisma: PrismaClient;
  workspaceId: string;
  automationSpecId: string;
}) {
  const spec = await input.prisma.automationSpec.findUniqueOrThrow({
    where: { id: input.automationSpecId },
    include: {
      versions: {
        include: {
          linksAsSource: true,
          linksAsTarget: true
        }
      }
    }
  });

  const nodes = spec.versions.map((version) => ({
    id: version.id,
    label: `${spec.name} v${version.versionNumber}`,
    published: version.published
  }));

  const edges = spec.versions.flatMap((version) =>
    version.linksAsSource.map((link) => ({
      id: link.id,
      source: link.sourceVersionId,
      target: link.targetVersionId,
      mode: link.mode
    }))
  );

  return {
    automationSpecId: spec.id,
    nodes,
    edges
  };
}
