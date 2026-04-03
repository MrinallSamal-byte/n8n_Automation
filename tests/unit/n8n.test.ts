import { N8nConnector } from "@automation-platform/integrations";

describe("n8n connector", () => {
  it("detects unavailable auth gracefully", async () => {
    let call = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        call += 1;
        if (call === 1) {
          return {
            ok: true,
            status: 200,
            headers: { get: () => "application/json" },
            json: async () => ({ version: "1.0.0" })
          };
        }
        return {
          ok: false,
          status: 401,
          headers: { get: () => "application/json" },
          json: async () => ({ message: "unauthorized" })
        };
      })
    );

    const connector = new N8nConnector();
    const result = await connector.detectCapabilities({
      id: "n8n-1",
      label: "Demo",
      baseUrl: "https://allowed.test",
      authMethod: "oauth2"
    });

    expect(result.connectivity).toBe(true);
    expect(result.authCheck).toBe(false);
    expect(result.notes.some((note) => /Authentication/i.test(note))).toBe(true);
  });
});

