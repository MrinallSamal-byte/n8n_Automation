import { AppShell } from "@/components/app-shell";
import { MetricsGrid } from "@/components/metrics-grid";
import { SectionHeader } from "@/components/section-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { demoData } from "@/lib/api";

export default function DashboardPage() {
  return (
    <AppShell currentPath="/dashboard">
      <SectionHeader
        eyebrow="Overview"
        title="Operational dashboard"
        description="Monitor active automations, approvals, model assignments, and queue health across the workspace."
        badge="App Platform ready"
      />
      <MetricsGrid
        items={[
          { label: "Projects", value: demoData.metrics.projects, detail: "Independent workstreams per workspace." },
          { label: "Automations", value: demoData.metrics.automations, detail: "Unlimited unless an admin quota is set." },
          { label: "Running executions", value: demoData.metrics.runningExecutions, detail: "Across native, n8n-backed, and hybrid modes." },
          { label: "Pending approvals", value: demoData.metrics.approvals, detail: "Human-in-the-loop holds for dangerous operations." }
        ]}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_0.9fr]">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-ink">Agent status</h3>
            <Badge>Streaming enabled</Badge>
          </div>
          {demoData.agents.map((agent) => (
            <div key={agent.name} className="flex items-center justify-between rounded-2xl border border-line bg-white px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-ink">{agent.name}</p>
                <p className="text-xs uppercase tracking-[0.2em] text-muted">{agent.model}</p>
              </div>
              <p className="rounded-full border border-line px-3 py-1 text-xs uppercase tracking-[0.16em] text-muted">{agent.status}</p>
            </div>
          ))}
        </Card>
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-ink">Queue and storage</h3>
            <Badge>DigitalOcean</Badge>
          </div>
          {[
            ["API service", "Healthy on /health/ready with PostgreSQL and Redis checks."],
            ["Worker queue", "BullMQ processing with retries, backoff, and resumable execution steps."],
            ["Artifact storage", "Workflow bundles and execution snapshots stored in Spaces."],
            ["Managed database", "PostgreSQL as the system of record with Prisma migrations."]
          ].map(([title, body]) => (
            <div key={title} className="rounded-2xl border border-line bg-white px-4 py-3">
              <p className="text-sm font-semibold text-ink">{title}</p>
              <p className="mt-1 text-sm text-muted">{body}</p>
            </div>
          ))}
        </Card>
      </div>
    </AppShell>
  );
}

