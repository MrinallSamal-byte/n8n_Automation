import { AppShell } from "@/components/app-shell";
import { SectionHeader } from "@/components/section-header";
import { Card } from "@/components/ui/card";

export default function AuditPage() {
  return (
    <AppShell currentPath="/audit">
      <SectionHeader
        eyebrow="Audit Logs"
        title="Every sensitive action leaves a trail"
        description="Track who published a workflow, triggered an execution, called an MCP tool, answered a clarification, or reconnected an n8n instance."
        badge="Immutable record"
      />
      <Card className="space-y-3">
        {[
          "automation.intent_submitted -> Created automation Lead intake qualification",
          "mcp.call -> Executed workspace-scoped tool after approval",
          "execution.start -> Queued dry-run execution for workflow version v3",
          "integration.reconnect -> Refreshed expired n8n session"
        ].map((item) => (
          <div key={item} className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink">
            {item}
          </div>
        ))}
      </Card>
    </AppShell>
  );
}

