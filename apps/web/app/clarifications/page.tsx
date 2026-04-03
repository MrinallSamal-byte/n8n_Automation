import { AppShell } from "@/components/app-shell";
import { CredentialRequestDialog } from "@/components/credential-request-dialog";
import { SectionHeader } from "@/components/section-header";
import { Card } from "@/components/ui/card";

export default function ClarificationsPage() {
  return (
    <AppShell currentPath="/clarifications">
      <SectionHeader
        eyebrow="Clarification Inbox"
        title="Resolve only blocking questions"
        description="The platform pauses only when a missing secret, OAuth connection, n8n login, MCP exposure, or required input blocks a safe continuation."
        badge="Blocking only"
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_0.7fr]">
        <Card className="space-y-4">
          {[
            ["Lead intake v3", "Which CRM API key should this automation use?", "Secret"],
            ["n8n handoff", "Connect the selected n8n instance before resuming.", "n8n login"],
            ["Workflow sync", "Expose the workflow through n8n MCP settings.", "MCP exposure"]
          ].map(([automation, question, kind]) => (
            <div key={question} className="rounded-2xl border border-line bg-white px-4 py-4">
              <p className="text-xs uppercase tracking-[0.2em] text-muted">{automation}</p>
              <p className="mt-2 text-sm font-semibold text-ink">{question}</p>
              <p className="mt-2 text-sm text-muted">{kind}</p>
            </div>
          ))}
        </Card>
        <Card className="space-y-4">
          <h3 className="text-lg font-semibold text-ink">Credential and connection actions</h3>
          <p className="text-sm text-muted">
            Requests are delayed until the exact step requires them. Secrets are encrypted at rest and never re-exposed after submission.
          </p>
          <CredentialRequestDialog />
        </Card>
      </div>
    </AppShell>
  );
}

