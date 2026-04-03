import { randomUUID } from "node:crypto";
import { AuthorizationError, ValidationError } from "@automation-platform/shared";

export interface McpServerConfig {
  key: string;
  workspaceId: string;
  url: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  retryCount?: number;
  allowTools?: string[];
  denyTools?: string[];
  dangerousToolPatterns?: string[];
  allowedHosts?: string[];
}

export interface McpDiscoveryResult {
  tools: Array<Record<string, unknown>>;
  resources: Array<Record<string, unknown>>;
  prompts: Array<Record<string, unknown>>;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validateHost(url: string, allowlist: string[] = []) {
  const parsed = new URL(url);
  if (allowlist.length > 0 && !allowlist.includes(parsed.hostname)) {
    throw new AuthorizationError(`Host ${parsed.hostname} is not in the workspace allowlist`);
  }
  return parsed;
}

function extractUrls(input: unknown, urls: string[] = []) {
  if (typeof input === "string") {
    try {
      const parsed = new URL(input);
      urls.push(parsed.toString());
    } catch {
      return urls;
    }
    return urls;
  }

  if (Array.isArray(input)) {
    for (const item of input) {
      extractUrls(item, urls);
    }
    return urls;
  }

  if (input && typeof input === "object") {
    for (const value of Object.values(input as Record<string, unknown>)) {
      extractUrls(value, urls);
    }
  }

  return urls;
}

export class McpRegistry {
  async discover(
    server: McpServerConfig,
    audit?: (event: Record<string, unknown>) => Promise<void> | void
  ): Promise<McpDiscoveryResult> {
    await this.initialize(server, audit);
    const [tools, resources, prompts] = await Promise.all([
      this.request(server, "tools/list", {}, audit),
      this.request(server, "resources/list", {}, audit),
      this.request(server, "prompts/list", {}, audit)
    ]);

    return {
      tools: Array.isArray(tools?.tools) ? tools.tools : [],
      resources: Array.isArray(resources?.resources) ? resources.resources : [],
      prompts: Array.isArray(prompts?.prompts) ? prompts.prompts : []
    };
  }

  async initialize(server: McpServerConfig, audit?: (event: Record<string, unknown>) => Promise<void> | void) {
    validateHost(server.url, server.allowedHosts);
    return this.request(
      server,
      "initialize",
      {
        clientInfo: {
          name: "digitalocean-automation-platform",
          version: "0.1.0"
        },
        capabilities: {
          tools: {},
          prompts: {},
          resources: {}
        }
      },
      audit
    );
  }

  async callTool(
    server: McpServerConfig,
    input: { name: string; arguments: Record<string, unknown> },
    audit?: (event: Record<string, unknown>) => Promise<void> | void
  ) {
    validateHost(server.url, server.allowedHosts);
    this.assertToolAllowed(server, input.name);
    this.assertToolArgumentsAllowed(server, input.arguments);

    const response = await this.request(
      server,
      "tools/call",
      {
        name: input.name,
        arguments: input.arguments
      },
      audit
    );

    return this.normalizeToolOutput(response);
  }

  requiresApproval(server: McpServerConfig, toolName: string) {
    const patterns = server.dangerousToolPatterns ?? ["delete", "update", "execute", "send", "create", "write"];
    return patterns.some((pattern) => new RegExp(pattern, "i").test(toolName));
  }

  private async request(
    server: McpServerConfig,
    method: string,
    params: Record<string, unknown>,
    audit?: (event: Record<string, unknown>) => Promise<void> | void
  ) {
    const timeoutMs = server.timeoutMs ?? 10_000;
    const retryCount = server.retryCount ?? 2;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      let lastError: unknown;
      for (let attempt = 0; attempt <= retryCount; attempt += 1) {
        try {
          const payload = {
            jsonrpc: "2.0",
            id: randomUUID(),
            method,
            params
          };

          await audit?.({
            type: "mcp_request",
            serverKey: server.key,
            method,
            params
          });

          const response = await fetch(server.url, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              ...server.headers
            },
            body: JSON.stringify(payload),
            signal: controller.signal
          });

          const body = await response.json();

          if (!response.ok || body.error) {
            throw new ValidationError(`MCP request failed for method ${method}`, body.error ?? body);
          }

          await audit?.({
            type: "mcp_response",
            serverKey: server.key,
            method,
            result: body.result
          });

          return body.result;
        } catch (error) {
          lastError = error;
          if (attempt < retryCount) {
            await wait(500 * (attempt + 1));
          }
        }
      }

      throw lastError;
    } finally {
      clearTimeout(timeout);
    }
  }

  private assertToolAllowed(server: McpServerConfig, toolName: string) {
    if (server.allowTools && !server.allowTools.includes(toolName)) {
      throw new AuthorizationError(`Tool ${toolName} is not exposed to this workspace`);
    }

    if (server.denyTools && server.denyTools.includes(toolName)) {
      throw new AuthorizationError(`Tool ${toolName} is explicitly denied for this workspace`);
    }
  }

  private assertToolArgumentsAllowed(server: McpServerConfig, input: Record<string, unknown>) {
    const urls = extractUrls(input);
    for (const url of urls) {
      validateHost(url, server.allowedHosts);
    }
  }

  private normalizeToolOutput(result: Record<string, unknown>) {
    if (Array.isArray(result.content)) {
      return {
        type: "content",
        content: result.content
      };
    }

    if (result.structuredContent) {
      return {
        type: "structured",
        content: result.structuredContent
      };
    }

    return {
      type: "raw",
      content: result
    };
  }
}
