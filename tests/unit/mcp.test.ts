import { McpRegistry } from "@automation-platform/mcp";

describe("mcp registry", () => {
  it("blocks tool calls to non-allowlisted hosts", async () => {
    const registry = new McpRegistry();

    await expect(
      registry.callTool(
        {
          key: "server",
          workspaceId: "workspace",
          url: "https://blocked.test/mcp",
          allowedHosts: ["allowed.test"]
        },
        {
          name: "files.read",
          arguments: {}
        }
      )
    ).rejects.toThrow(/allowlist/i);
  });

  it("normalizes structured tool output", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          jsonrpc: "2.0",
          result: {
            structuredContent: {
              ok: true
            }
          }
        })
      }))
    );

    const registry = new McpRegistry();
    const result = await registry.callTool(
      {
        key: "server",
        workspaceId: "workspace",
        url: "https://allowed.test/mcp",
        allowedHosts: ["allowed.test"]
      },
      {
        name: "status",
        arguments: {}
      }
    );

    expect(result).toEqual({
      type: "structured",
      content: {
        ok: true
      }
    });
  });
});

