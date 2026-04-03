import Link from "next/link";
import { ArrowRight, ShieldCheck, Workflow, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground md:px-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <section className="overflow-hidden rounded-[40px] border border-line bg-panel px-8 py-12 shadow-panel">
          <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-6">
              <p className="text-xs uppercase tracking-[0.32em] text-muted">DigitalOcean-first automation fabric</p>
              <h1 className="max-w-4xl text-5xl font-semibold leading-tight text-ink md:text-6xl">
                Multi-agent automation planning, validation, and publishing without unsafe shortcuts.
              </h1>
              <p className="max-w-2xl text-lg text-muted">
                Describe an automation in plain language. The platform clarifies only when it actually reaches a missing dependency, then plans, builds, validates, dry-runs, and publishes through a typed runtime with optional n8n sync.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/dashboard">
                    Open dashboard
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="secondary" size="lg">
                  <Link href="/login">Sign in</Link>
                </Button>
              </div>
            </div>
            <Card className="grid gap-4 bg-[#fff6ec]">
              {[
                ["Workflow graph runtime", "Typed graph execution with versioning, idempotency, snapshots, and rollback."],
                ["Guarded integrations", "n8n, MCP, secrets, OAuth, webhooks, and outbound network policies under audit."],
                ["Operational visibility", "Agent activity, model assignments, execution traces, approvals, and dependency graphs."]
              ].map(([title, body]) => (
                <div key={title} className="rounded-[24px] border border-line bg-panel px-5 py-4">
                  <p className="text-sm font-semibold text-ink">{title}</p>
                  <p className="mt-2 text-sm text-muted">{body}</p>
                </div>
              ))}
            </Card>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Workflow,
              title: "Typed workflow engine",
              body: "Manual, schedule, webhook, LLM, MCP, n8n, approvals, storage, memory, and linked automation nodes."
            },
            {
              icon: Wrench,
              title: "DigitalOcean deployment shape",
              body: "App Platform web + API + worker, managed PostgreSQL, Redis-compatible queue, Spaces artifacts, and health checks."
            },
            {
              icon: ShieldCheck,
              title: "Safety by default",
              body: "Approval gates, secret redaction, workspace allowlists, rate limits, cookie sessions, cycle detection, and audit logs."
            }
          ].map((feature) => (
            <Card key={feature.title} className="space-y-4">
              <feature.icon className="h-10 w-10 text-accent" />
              <div className="space-y-2">
                <h2 className="text-xl font-semibold text-ink">{feature.title}</h2>
                <p className="text-sm text-muted">{feature.body}</p>
              </div>
            </Card>
          ))}
        </section>
      </div>
    </main>
  );
}

