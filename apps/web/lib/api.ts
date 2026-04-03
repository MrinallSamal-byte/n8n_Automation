export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...(init?.headers ?? {})
      },
      cache: "no-store",
      credentials: "include"
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export const demoData = {
  metrics: {
    projects: 4,
    automations: 19,
    runningExecutions: 3,
    approvals: 2
  },
  agents: [
    { name: "Planner", model: "qwen/qwen3.6-plus:free", status: "Active" },
    { name: "Critic", model: "stepfun/step-3.5-flash:free", status: "Idle" },
    { name: "Memory", model: "arcee-ai/trinity-large-preview:free", status: "Ready" }
  ]
};

