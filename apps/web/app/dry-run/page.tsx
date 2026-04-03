import { AppShell } from "@/components/app-shell";
import { GraphView } from "@/components/graph-view";
import { SectionHeader } from "@/components/section-header";
import { Card } from "@/components/ui/card";

export default function DryRunPage() {
  return (
    <AppShell currentPath="/dry-run">
      <SectionHeader
        eyebrow="Dry Run"
        title="Preview execution before going live"
        description="Dry-run mode simulates side effects, validates approval gates, checks missing credentials, and snapshots every step without mutating external systems."
        badge="No side effects"
      />
      <div className="space-y-6">
        <GraphView
          title="Dry-run execution path"
          nodes={[
            { id: "trigger", label: "Webhook" },
            { id: "plan", label: "Plan" },
            { id: "approve", label: "Approval" },
            { id: "storage", label: "Artifact write" },
            { id: "end", label: "Success" }
          ]}
          edges={[
            { id: "e1", source: "trigger", target: "plan" },
            { id: "e2", source: "plan", target: "approve", mode: "dangerous op" },
            { id: "e3", source: "approve", target: "storage", mode: "simulated" },
            { id: "e4", source: "storage", target: "end" }
          ]}
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4">
            <h3 className="text-lg font-semibold text-ink">Dry-run findings</h3>
            {[
              "Missing Stripe API key will block live run at step 3.",
              "n8n instance is connected but MCP workflow exposure is missing.",
              "Outbound webhook host is allowlisted and safe."
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink">
                {item}
              </div>
            ))}
          </Card>
          <Card className="space-y-4">
            <h3 className="text-lg font-semibold text-ink">Runtime mode summary</h3>
            {[
              "Native engine mode handles trigger parsing, memory, approval gating, and artifact storage.",
              "n8n-backed mode is used only after the selected instance passes capability checks.",
              "Hybrid mode keeps external automation optional and reversible."
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink">
                {item}
              </div>
            ))}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

