import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function ExecutionsPage() {
  return (
    <AppShell currentPath="/executions">
      <SectionHeader
        eyebrow="Executions"
        title="Execution history and trace links"
        description="Track queued, running, waiting, succeeded, failed, or cancelled runs with step-level visibility."
        badge="SSE trace"
      />
      <Card className="space-y-4">
        {[
          ["exec-demo-1", "Lead intake qualification", "running", "/executions/demo-1"],
          ["exec-demo-2", "Renewal reminder", "waiting", "/executions/demo-2"],
          ["exec-demo-3", "n8n sync handoff", "failed", "/executions/demo-3"]
        ].map(([id, name, status, href]) => (
          <div key={id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white px-4 py-4">
            <div>
              <p className="text-sm font-semibold text-ink">{name}</p>
              <p className="text-xs uppercase tracking-[0.2em] text-muted">{id}</p>
            </div>
            <div className="flex items-center gap-3">
              <p className="rounded-full border border-line px-3 py-1 text-xs uppercase tracking-[0.16em] text-muted">{status}</p>
              <Button variant="secondary" asChild>
                <Link href={href}>Open trace</Link>
              </Button>
            </div>
          </div>
        ))}
      </Card>
    </AppShell>
  );
}

