import { AppShell } from "@/components/app-shell";
import { SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function ApprovalsPage() {
  return (
    <AppShell currentPath="/approvals">
      <SectionHeader
        eyebrow="Approval Center"
        title="Human review for dangerous or external side effects"
        description="Approve or reject high-impact actions such as external writes, credential exposure, destructive tool calls, or linked automation fan-out."
        badge="Policy gated"
      />
      <Card className="space-y-4">
        {[
          ["Sync CRM deal into production", "Requested by Executor", "Dangerous external write"],
          ["Expose workflow to n8n MCP", "Requested by Integration Agent", "Changes visibility boundary"],
          ["Trigger downstream billing automation", "Requested by Builder", "Parent-child fan-out"]
        ].map(([title, agent, reason]) => (
          <div key={title} className="rounded-[28px] border border-line bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-ink">{title}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.2em] text-muted">{agent}</p>
                <p className="mt-3 text-sm text-muted">{reason}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm">Approve</Button>
                <Button size="sm" variant="secondary">
                  Reject
                </Button>
              </div>
            </div>
          </div>
        ))}
      </Card>
    </AppShell>
  );
}

