import { AppShell } from "@/components/app-shell";
import { SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function N8nPage() {
  return (
    <AppShell currentPath="/integrations">
      <SectionHeader
        eyebrow="n8n Connections"
        title="Manage multiple n8n instances per workspace"
        description="Each n8n instance keeps its own base URL, sign-in URL, webhook base, MCP settings link, admin link, auth method, and capability summary."
        badge="Needs attention supported"
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_0.8fr]">
        <Card className="space-y-4">
          {[
            ["Demo n8n Cloud", "Needs attention", "Open n8n login", "Open MCP settings", "Reconnect n8n"],
            ["Sales ops self-hosted", "Connected", "Switch n8n instance", "Open users/settings", "Run capability probe"]
          ].map(([label, status, a, b, c]) => (
            <div key={label} className="rounded-[28px] border border-line bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-ink">{label}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.2em] text-muted">{status}</p>
                  <p className="mt-3 text-sm text-muted">
                    Configured links explain why the user is being redirected and return them to the product after the external step.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm">{a}</Button>
                  <Button size="sm" variant="secondary">
                    {b}
                  </Button>
                  <Button size="sm" variant="ghost">
                    {c}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </Card>
        <Card className="space-y-4">
          <h3 className="text-lg font-semibold text-ink">Capability summary</h3>
          {[
            "Connectivity check",
            "Auth check",
            "Workflow read/list capability",
            "Workflow create/update capability",
            "Webhook support",
            "MCP support"
          ].map((capability) => (
            <div key={capability} className="rounded-2xl border border-line bg-white px-4 py-3">
              <p className="text-sm text-ink">{capability}</p>
            </div>
          ))}
        </Card>
      </div>
    </AppShell>
  );
}

