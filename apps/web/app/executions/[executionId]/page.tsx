import { AppShell } from "@/components/app-shell";
import { ExecutionStream } from "@/components/execution-stream";
import { SectionHeader } from "@/components/section-header";
import { Card } from "@/components/ui/card";

export default function ExecutionDetailPage({ params }: { params: { executionId: string } }) {
  return (
    <AppShell currentPath="/executions">
      <SectionHeader
        eyebrow="Execution Trace"
        title={`Live trace for ${params.executionId}`}
        description="Streaming timeline of agent summaries, runtime step state, and waiting-for-user events."
        badge="Dry-run vs live visible"
      />
      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="space-y-4">
          <h3 className="text-lg font-semibold text-ink">Run metadata</h3>
          {[
            ["Runtime mode", "Hybrid"],
            ["Attached n8n instance", "Demo n8n Cloud"],
            ["Execution type", "Dry run"],
            ["Current blocker", "Awaiting approval for outbound CRM write"]
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-line bg-white px-4 py-3">
              <p className="text-xs uppercase tracking-[0.2em] text-muted">{label}</p>
              <p className="mt-1 text-sm font-semibold text-ink">{value}</p>
            </div>
          ))}
        </Card>
        <ExecutionStream executionId={params.executionId} />
      </div>
    </AppShell>
  );
}

