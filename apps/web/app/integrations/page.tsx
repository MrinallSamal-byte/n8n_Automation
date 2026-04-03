import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function IntegrationsPage() {
  return (
    <AppShell currentPath="/integrations">
      <SectionHeader
        eyebrow="Integrations"
        title="Connections, capabilities, and approvals"
        description="Manage reusable integration instances, connection state, capability flags, and per-workspace tool exposure."
        badge="MCP + n8n + native"
      />
      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-ink">Integration catalog</h3>
            <Button variant="secondary" asChild>
              <Link href="/integrations/n8n">Open n8n connections</Link>
            </Button>
          </div>
          {[
            ["n8n", "Optional external automation system with capability probing and workflow sync."],
            ["MCP servers", "Workspace-scoped tool and resource discovery with audit logging."],
            ["Webhooks", "Signed inbound and outbound endpoints for linked automations and external systems."]
          ].map(([name, body]) => (
            <div key={name} className="rounded-2xl border border-line bg-white px-4 py-3">
              <p className="text-sm font-semibold text-ink">{name}</p>
              <p className="mt-1 text-sm text-muted">{body}</p>
            </div>
          ))}
        </Card>
        <Card className="space-y-4">
          <h3 className="text-lg font-semibold text-ink">Capability rules</h3>
          {[
            "Never expose non-approved MCP tools to the model.",
            "Never assume all n8n workflows are visible or writable.",
            "Use workspace allowlists for outbound URLs and remote MCP hosts.",
            "Pause for approval before dangerous or irreversible side effects."
          ].map((item) => (
            <div key={item} className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink">
              {item}
            </div>
          ))}
        </Card>
      </div>
    </AppShell>
  );
}

