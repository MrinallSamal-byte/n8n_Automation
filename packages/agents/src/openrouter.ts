import { ValidationError } from "@automation-platform/shared";
import { z } from "zod";

const openRouterResponseSchema = z.object({
  choices: z.array(
    z.object({
      message: z.object({
        content: z.union([z.string(), z.array(z.any())]).optional(),
        tool_calls: z.array(z.any()).optional()
      })
    })
  ),
  usage: z
    .object({
      prompt_tokens: z.number().optional(),
      completion_tokens: z.number().optional(),
      total_tokens: z.number().optional()
    })
    .optional()
});

export interface OpenRouterMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface OpenRouterRequest<T> {
  apiKey: string;
  baseUrl: string;
  model: string;
  messages: OpenRouterMessage[];
  responseSchema?: z.ZodType<T>;
  tools?: Array<Record<string, unknown>>;
  timeoutMs?: number;
}

export interface OpenRouterResult<T> {
  output: T;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export class OpenRouterClient {
  async complete<T>(request: OpenRouterRequest<T>): Promise<OpenRouterResult<T>> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), request.timeoutMs ?? 15_000);

    try {
      const response = await fetch(`${request.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${request.apiKey}`,
          "content-type": "application/json"
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: request.model,
          messages: request.messages,
          tools: request.tools,
          response_format: request.responseSchema
            ? {
                type: "json_object"
              }
            : undefined
        })
      });

      const json = await response.json();
      if (!response.ok) {
        throw new ValidationError(`OpenRouter request failed for ${request.model}`, json);
      }

      const parsed = openRouterResponseSchema.parse(json);
      const firstMessage = parsed.choices[0]?.message?.content;
      const rawText = Array.isArray(firstMessage)
        ? firstMessage.map((item) => (typeof item === "string" ? item : JSON.stringify(item))).join("\n")
        : firstMessage ?? "";

      const output = request.responseSchema ? request.responseSchema.parse(JSON.parse(String(rawText || "{}"))) : (rawText as T);

      return {
        output,
        promptTokens: parsed.usage?.prompt_tokens ?? 0,
        completionTokens: parsed.usage?.completion_tokens ?? 0,
        totalTokens: parsed.usage?.total_tokens ?? 0
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
