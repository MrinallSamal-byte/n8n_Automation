import { AppError, DependencyError } from "@automation-platform/shared";

export interface N8nInstanceConfig {
  id: string;
  label: string;
  baseUrl: string;
  signInUrl?: string | null;
  mcpSettingsUrl?: string | null;
  usersSettingsUrl?: string | null;
  webhookBaseUrl?: string | null;
  authMethod: "api_key" | "oauth2" | "session_token" | "basic_auth" | "none";
  token?: string | null;
  capabilityFlags?: Record<string, unknown> | null;
}

export interface N8nCapabilitySummary {
  connectivity: boolean;
  authCheck: boolean;
  workflowRead: boolean;
  workflowWrite: boolean;
  webhook: boolean;
  mcp: boolean;
  version?: string;
  notes: string[];
}

async function safeFetchJson(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json") ? await response.json() : await response.text();
  return { response, body };
}

function buildApiUrl(instance: N8nInstanceConfig, path: string) {
  const apiBasePath = String(instance.capabilityFlags?.apiBasePath ?? "/api/v1");
  const base = instance.baseUrl.replace(/\/$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${apiBasePath}${normalizedPath}`;
}

function authHeaders(instance: N8nInstanceConfig) {
  if (!instance.token) {
    return {} as Record<string, string>;
  }

  if (instance.authMethod === "api_key" || instance.authMethod === "session_token" || instance.authMethod === "oauth2") {
    return {
      Authorization: `Bearer ${instance.token}`
    } satisfies Record<string, string>;
  }

  return {} as Record<string, string>;
}

export class N8nConnector {
  async checkConnectivity(instance: N8nInstanceConfig) {
    try {
      const { response, body } = await safeFetchJson(instance.baseUrl, {
        headers: authHeaders(instance)
      });

      return {
        ok: response.ok,
        status: response.status,
        body
      };
    } catch (error) {
      return {
        ok: false,
        status: 0,
        body: {
          message: error instanceof Error ? error.message : "Unknown connectivity error"
        }
      };
    }
  }

  async checkAuth(instance: N8nInstanceConfig) {
    const { response, body } = await safeFetchJson(buildApiUrl(instance, "/me"), {
      headers: {
        ...authHeaders(instance)
      }
    });

    return {
      ok: response.ok,
      status: response.status,
      body
    };
  }

  async detectCapabilities(instance: N8nInstanceConfig): Promise<N8nCapabilitySummary> {
    const notes: string[] = [];
    const connectivity = await this.checkConnectivity(instance);
    const auth = instance.token ? await this.checkAuth(instance).catch(() => ({ ok: false })) : { ok: false };
    const workflows = await safeFetchJson(buildApiUrl(instance, "/workflows"), {
      headers: {
        ...authHeaders(instance)
      }
    }).catch(() => ({ response: { ok: false, status: 0 }, body: null as unknown }));

    const connectivityOk = connectivity.ok;
    const authOk = auth.ok;
    const workflowRead = Boolean(workflows.response.ok);
    const workflowWrite = workflowRead && instance.authMethod !== "none";
    const webhook = Boolean(instance.webhookBaseUrl);
    const mcp = Boolean(instance.mcpSettingsUrl || instance.capabilityFlags?.mcpEnabled);

    if (!connectivityOk) {
      notes.push("Base instance URL is unreachable.");
    }
    if (!authOk) {
      notes.push("Authentication is missing or expired.");
    }
    if (!workflowRead) {
      notes.push("Workflow read/list API could not be confirmed.");
    }
    if (!mcp) {
      notes.push("MCP exposure is not configured for this instance.");
    }

    const version = typeof connectivity.body === "object" && connectivity.body && "version" in (connectivity.body as Record<string, unknown>)
      ? String((connectivity.body as Record<string, unknown>).version)
      : undefined;

    return {
      connectivity: connectivityOk,
      authCheck: authOk,
      workflowRead,
      workflowWrite,
      webhook,
      mcp,
      version,
      notes
    };
  }

  async listWorkflows(instance: N8nInstanceConfig) {
    const { response, body } = await safeFetchJson(buildApiUrl(instance, "/workflows"), {
      headers: authHeaders(instance)
    });

    if (!response.ok) {
      throw new DependencyError("Unable to list workflows from n8n", body);
    }

    return body;
  }

  async upsertWorkflow(instance: N8nInstanceConfig, workflow: Record<string, unknown>) {
    if (!instance.token) {
      throw new DependencyError("n8n authentication is required before syncing workflows");
    }

    const existingId = workflow.id ? String(workflow.id) : undefined;
    const path = existingId ? `/workflows/${existingId}` : "/workflows";
    const method = existingId ? "PATCH" : "POST";
    const { response, body } = await safeFetchJson(buildApiUrl(instance, path), {
      method,
      headers: {
        "content-type": "application/json",
        ...authHeaders(instance)
      },
      body: JSON.stringify(workflow)
    });

    if (!response.ok) {
      throw new DependencyError("Unable to create or update workflow in n8n", body);
    }

    return body;
  }

  async executeWebhook(instance: N8nInstanceConfig, webhookPath: string, payload: Record<string, unknown>) {
    if (!instance.webhookBaseUrl) {
      throw new DependencyError("This n8n instance does not expose a webhook base URL");
    }

    const targetUrl = `${instance.webhookBaseUrl.replace(/\/$/, "")}/${webhookPath.replace(/^\//, "")}`;
    const { response, body } = await safeFetchJson(targetUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new DependencyError("n8n webhook execution failed", body);
    }

    return body;
  }

  async syncWorkflow(instance: N8nInstanceConfig, workflow: Record<string, unknown>) {
    const capabilities = await this.detectCapabilities(instance);
    if (!capabilities.workflowWrite) {
      throw new AppError("This n8n instance does not support workflow synchronization with the current credentials", 412, "N8N_SYNC_UNAVAILABLE", capabilities);
    }

    return this.upsertWorkflow(instance, workflow);
  }
}
