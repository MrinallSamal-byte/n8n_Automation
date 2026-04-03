import { AppShell } from "@/components/app-shell";
import { SectionHeader } from "@/components/section-header";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function SettingsPage() {
  return (
    <AppShell currentPath="/settings">
      <SectionHeader
        eyebrow="Settings"
        title="Models, guardrails, and workspace limits"
        description="Control model chains, outbound allowlists, approval behavior, quotas, and hybrid runtime defaults."
        badge="Workspace scoped"
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="space-y-4">
          <h3 className="text-lg font-semibold text-ink">Model registry</h3>
          <Input defaultValue="qwen/qwen3.6-plus:free, arcee-ai/trinity-large-preview:free, openrouter/free" />
          <Input defaultValue="stepfun/step-3.5-flash:free, qwen/qwen3.6-plus:free, openrouter/free" />
          <Input defaultValue="arcee-ai/trinity-large-preview:free, qwen/qwen3.6-plus:free, openrouter/free" />
        </Card>
        <Card className="space-y-4">
          <h3 className="text-lg font-semibold text-ink">Guardrails</h3>
          {[
            "Outbound URL allowlist enforced before HTTP and MCP calls.",
            "Approval required for external writes, destructive operations, and linked automation fan-out.",
            "Budget caps enforced per run with model fallback depth tracked."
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
