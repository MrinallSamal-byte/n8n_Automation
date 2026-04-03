import { decryptSecret, encryptSecret, redactObject, redactString } from "@automation-platform/shared";

describe("secret redaction and encryption", () => {
  it("redacts secrets from object logs", () => {
    expect(
      redactObject({
        token: "super-secret-token",
        nested: {
          apiKey: "another-secret"
        }
      })
    ).toEqual({
      token: "[REDACTED]",
      nested: {
        apiKey: "[REDACTED]"
      }
    });
  });

  it("encrypts and decrypts secret payloads", () => {
    const ciphertext = encryptSecret("secret-value", "12345678901234567890123456789012");
    expect(decryptSecret(ciphertext, "12345678901234567890123456789012")).toBe("secret-value");
    expect(redactString("Bearer super-secret-token")).toContain("[REDACTED]");
  });
});

