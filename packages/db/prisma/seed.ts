import bcrypt from "bcryptjs";
import { PrismaClient, WorkflowRuntimeMode, WorkspaceRole, IntegrationKind, IntegrationAuthMethod, IntegrationStatus } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("ChangeMe123!", 10);

  const user = await prisma.user.upsert({
    where: { email: "demo@automation.local" },
    update: {},
    create: {
      email: "demo@automation.local",
      name: "Demo Operator",
      passwordHash
    }
  });

  const workspace = await prisma.workspace.upsert({
    where: { slug: "demo-workspace" },
    update: {},
    create: {
      name: "Demo Workspace",
      slug: "demo-workspace",
      quotaConfig: {
        maxProjects: 100,
        maxAutomations: 1000
      },
      guardrailConfig: {
        outboundAllowlist: ["api.openrouter.ai", "api.n8n.cloud"]
      }
    }
  });

  await prisma.workspaceMembership.upsert({
    where: {
      workspaceId_userId: {
        workspaceId: workspace.id,
        userId: user.id
      }
    },
    update: { role: WorkspaceRole.owner },
    create: {
      workspaceId: workspace.id,
      userId: user.id,
      role: WorkspaceRole.owner
    }
  });

  const project = await prisma.project.upsert({
    where: { id: "00000000-0000-0000-0000-000000000001" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      workspaceId: workspace.id,
      name: "Revenue Operations",
      description: "Seed project for local development"
    }
  });

  const integration = await prisma.integration.upsert({
    where: { key: "n8n" },
    update: {},
    create: {
      key: "n8n",
      name: "n8n",
      description: "External and MCP-backed n8n automation instances",
      kind: IntegrationKind.n8n,
      defaultCapabilities: {
        connectivity: true,
        authCheck: true,
        workflowRead: true,
        workflowWrite: true,
        webhook: true,
        mcp: false
      }
    }
  });

  const automation = await prisma.automationSpec.create({
    data: {
      workspaceId: workspace.id,
      projectId: project.id,
      createdByUserId: user.id,
      name: "Lead Intake Qualification",
      description: "Seed automation for demo flows",
      sourcePrompt: "When a new lead arrives by webhook, qualify it and notify sales.",
      runtimeMode: WorkflowRuntimeMode.native
    }
  });

  const blueprint = await prisma.workflowBlueprint.create({
    data: {
      automationSpecId: automation.id,
      name: "Lead Intake Qualification",
      summary: "Webhook lead capture with qualification and notification",
      runtimeMode: WorkflowRuntimeMode.native,
      nodes: {
        create: [
          {
            nodeKey: "trigger",
            type: "trigger.webhook",
            name: "Lead webhook",
            config: { path: "/hooks/leads" }
          },
          {
            nodeKey: "classify",
            type: "llm.classify",
            name: "Classify lead",
            config: { labels: ["hot", "warm", "cold"] }
          },
          {
            nodeKey: "notify",
            type: "notify.webhook",
            name: "Notify CRM",
            config: { url: "https://example.com/crm" }
          },
          {
            nodeKey: "end",
            type: "end.success",
            name: "Complete",
            config: {}
          }
        ]
      },
      edges: {
        create: [
          { edgeKey: "e1", sourceNodeKey: "trigger", targetNodeKey: "classify" },
          { edgeKey: "e2", sourceNodeKey: "classify", targetNodeKey: "notify" },
          { edgeKey: "e3", sourceNodeKey: "notify", targetNodeKey: "end" }
        ]
      }
    }
  });

  const version = await prisma.workflowVersion.create({
    data: {
      automationSpecId: automation.id,
      blueprintId: blueprint.id,
      createdByUserId: user.id,
      versionNumber: 1,
      label: "v1",
      runtimeMode: WorkflowRuntimeMode.native,
      published: true,
      isDraft: false,
      status: "published",
      snapshot: {
        summary: blueprint.summary
      }
    }
  });

  await prisma.automationSpec.update({
    where: { id: automation.id },
    data: {
      currentVersionId: version.id
    }
  });

  await prisma.integrationInstance.create({
    data: {
      workspaceId: workspace.id,
      integrationId: integration.id,
      createdByUserId: user.id,
      label: "Demo n8n Cloud",
      baseUrl: "https://demo-n8n.example.com",
      signInUrl: "https://demo-n8n.example.com/signin",
      mcpSettingsUrl: "https://demo-n8n.example.com/settings/mcp",
      usersSettingsUrl: "https://demo-n8n.example.com/settings/users",
      webhookBaseUrl: "https://demo-n8n.example.com/webhook",
      authMethod: IntegrationAuthMethod.oauth2,
      status: IntegrationStatus.attention_required,
      capabilityFlags: {
        connectivity: false,
        authCheck: false,
        workflowRead: false,
        workflowWrite: false,
        webhook: true,
        mcp: false
      }
    }
  });

  console.log("Seed completed", { user: user.email, workspace: workspace.slug, automationId: automation.id });
}

main()
  .catch(async (error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

