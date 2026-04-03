"use client";

import { useMemo, useState } from "react";
import { GraphView } from "@/components/graph-view";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { API_BASE_URL } from "@/lib/api";

const defaultPrompt =
  "When a new lead arrives by webhook, qualify it with an LLM, ask for missing CRM credentials only if needed, sync the lead into n8n if the connected instance supports workflow write, and notify sales if the lead is hot.";

export function BuilderConsole() {
  const [prompt, setPrompt] = useState(defaultPrompt);
  const [status, setStatus] = useState<"idle" | "submitting" | "done">("idle");

  const previewGraph = useMemo(
    () => ({
      nodes: [
        { id: "trigger", label: "Webhook trigger" },
        { id: "classify", label: "LLM qualification" },
        { id: "approval", label: "Credential request" },
        { id: "n8n", label: "n8n execution" },
        { id: "notify", label: "Sales notification" },
        { id: "end", label: "Publish result" }
      ],
      edges: [
        { id: "e1", source: "trigger", target: "classify" },
        { id: "e2", source: "classify", target: "approval", mode: "needs secret" },
        { id: "e3", source: "approval", target: "n8n", mode: "resume" },
        { id: "e4", source: "n8n", target: "notify" },
        { id: "e5", source: "notify", target: "end" }
      ]
    }),
    []
  );

  async function submitPrompt() {
    setStatus("submitting");

    try {
      await fetch(`${API_BASE_URL}/automations/intent`, {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify({
          workspaceId: "00000000-0000-0000-0000-000000000100",
          projectId: "00000000-0000-0000-0000-000000000001",
          prompt,
          dryRun: true,
          runtimeMode: "hybrid"
        })
      });
    } catch {
      return setStatus("done");
    }

    setStatus("done");
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
      <Card className="space-y-5">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.32em] text-muted">Automation Builder Chat</p>
          <h3 className="text-2xl font-semibold text-ink">Describe the automation in plain language</h3>
          <p className="text-sm text-muted">
            The system will clarify only when it reaches a blocking dependency such as a missing secret, OAuth connection, webhook, or n8n login.
          </p>
        </div>
        <Textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} />
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={submitPrompt} disabled={status === "submitting"}>
            {status === "submitting" ? "Planning..." : "Generate automation"}
          </Button>
          <Button variant="secondary">Resume waiting run</Button>
          <span className="text-sm text-muted">
            Active agents: Intake, Clarifier, Planner, Integration, Builder, Critic
          </span>
        </div>
      </Card>
      <Card className="space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.32em] text-muted">Agent Runtime</p>
          <h3 className="text-2xl font-semibold text-ink">Real-time control strip</h3>
        </div>
        {[
          ["Intake", "qwen/qwen3.6-plus:free", "Completed"],
          ["Planner", "qwen/qwen3.6-plus:free", "Running"],
          ["Critic", "stepfun/step-3.5-flash:free", "Waiting"],
          ["Executor", "qwen/qwen3.6-plus:free", "Idle"]
        ].map(([agent, model, state]) => (
          <div key={agent} className="rounded-2xl border border-line bg-white px-4 py-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-ink">{agent}</p>
                <p className="text-xs uppercase tracking-[0.2em] text-muted">{model}</p>
              </div>
              <p className="rounded-full border border-line px-3 py-1 text-xs uppercase tracking-[0.16em] text-muted">{state}</p>
            </div>
          </div>
        ))}
      </Card>
      <div className="xl:col-span-2">
        <GraphView title="Generated workflow graph preview" nodes={previewGraph.nodes} edges={previewGraph.edges} />
      </div>
    </div>
  );
}

