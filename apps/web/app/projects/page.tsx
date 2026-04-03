import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { GraphView } from "@/components/graph-view";
import { SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const projectGraph = {
  nodes: [
    { id: "a1", label: "Lead intake v3" },
    { id: "a2", label: "CRM enrichment v2" },
    { id: "a3", label: "Follow-up notifier v4" }
  ],
  edges: [
    { id: "l1", source: "a1", target: "a2", mode: "webhook" },
    { id: "l2", source: "a2", target: "a3", mode: "shared memory" }
  ]
};

export default function ProjectsPage() {
  return (
    <AppShell currentPath="/projects">
      <SectionHeader
        eyebrow="Projects"
        title="Projects and linked automations"
        description="Organize many automations inside a workspace, clone or fork them, and inspect dependency graphs before publishing."
        badge="Unlimited automations"
      />
      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-ink">Revenue Operations</h3>
            <Button variant="secondary" asChild>
              <Link href="/builder">Create automation</Link>
            </Button>
          </div>
          {[
            ["Lead intake", "Draft v3", "Hybrid"],
            ["Renewal reminder", "Published v2", "Native"],
            ["n8n handoff", "Waiting for login", "n8n-backed"]
          ].map(([name, status, mode]) => (
            <div key={name} className="rounded-2xl border border-line bg-white px-4 py-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-ink">{name}</p>
                  <p className="text-xs uppercase tracking-[0.2em] text-muted">{mode}</p>
                </div>
                <p className="rounded-full border border-line px-3 py-1 text-xs uppercase tracking-[0.16em] text-muted">{status}</p>
              </div>
            </div>
          ))}
        </Card>
        <GraphView title="Automation linking graph" nodes={projectGraph.nodes} edges={projectGraph.edges} />
      </div>
    </AppShell>
  );
}

