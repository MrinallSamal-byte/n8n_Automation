"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { API_BASE_URL } from "@/lib/api";

interface StreamEvent {
  timestamp: string;
  agentName: string;
  modelName: string;
  actionType: string;
  status: string;
  summary: string;
}

export function ExecutionStream({ executionId }: { executionId: string }) {
  const [events, setEvents] = useState<StreamEvent[]>([]);

  useEffect(() => {
    const stream = new EventSource(`${API_BASE_URL}/executions/${executionId}/stream`, { withCredentials: true });
    stream.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as StreamEvent;
        setEvents((current) => [...current.slice(-14), parsed]);
      } catch {
        return;
      }
    };
    return () => {
      stream.close();
    };
  }, [executionId]);

  return (
    <Card className="space-y-4">
      <div>
        <p className="text-xs uppercase tracking-[0.32em] text-muted">Live Trace</p>
        <h3 className="text-lg font-semibold text-ink">Execution event stream</h3>
      </div>
      <div className="space-y-3">
        {events.length === 0 ? <p className="text-sm text-muted">Waiting for events...</p> : null}
        {events.map((event, index) => (
          <div key={`${event.timestamp}-${index}`} className="rounded-2xl border border-line bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.2em] text-muted">
              <span>{event.agentName}</span>
              <span>{event.modelName}</span>
              <span>{event.status}</span>
            </div>
            <p className="mt-2 text-sm text-ink">{event.summary}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

