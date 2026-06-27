import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 驗證可插拔 LLM 供應商的「真實解析路徑」（非 rule fallback）：
 * 以 mock 全域 fetch 模擬 Ollama / OpenAI 相容端點的回應，
 * 確認 chatJSON 會正確呼叫對應端點、解析 JSON，且 provider 標記正確。
 */

const schema = {
  type: "object",
  properties: {
    item: { type: "string" },
    quantity: { type: "number" },
  },
  required: ["item", "quantity"],
  additionalProperties: false,
};

const messages = [
  { role: "system" as const, content: "解析詢價" },
  { role: "user" as const, content: "我要訂製環保袋 1000 個" },
];

const ruleFallback = () => ({ _fallback: true });

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  vi.resetModules();
  process.env = { ...ORIGINAL_ENV };
});

afterEach(() => {
  vi.restoreAllMocks();
  process.env = { ...ORIGINAL_ENV };
});

describe("chatJSON — Ollama 路徑", () => {
  it("provider=ollama 時呼叫 /api/chat 並回傳解析結果（非 fallback）", async () => {
    process.env.LLM_PROVIDER = "ollama";
    process.env.OLLAMA_BASE_URL = "http://ollama.test:11434";
    process.env.OLLAMA_MODEL = "test-model";

    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe("http://ollama.test:11434/api/chat");
      return new Response(
        JSON.stringify({
          message: { content: JSON.stringify({ item: "環保購物袋", quantity: 1000 }) },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    const { chatJSON } = await import("./llmProvider");
    const r = await chatJSON({ messages, schema, schemaName: "inquiry", ruleFallback });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(r.provider).toBe("ollama");
    expect(r.data).toEqual({ item: "環保購物袋", quantity: 1000 });
  });

  it("Ollama 服務不可用且允許 fallback 時，退回 rule", async () => {
    process.env.LLM_PROVIDER = "ollama";
    process.env.LLM_RULE_FALLBACK = "true";

    const fetchMock = vi.fn(async () => {
      throw new Error("fetch failed");
    });
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    const { chatJSON } = await import("./llmProvider");
    const r = await chatJSON({ messages, schema, ruleFallback });

    expect(r.provider).toBe("rule");
    expect(r.data).toEqual({ _fallback: true });
  });

  it("Ollama 服務不可用且關閉 fallback 時，拋出錯誤", async () => {
    process.env.LLM_PROVIDER = "ollama";
    process.env.LLM_RULE_FALLBACK = "false";

    const fetchMock = vi.fn(async () => {
      throw new Error("fetch failed");
    });
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    const { chatJSON } = await import("./llmProvider");
    await expect(
      chatJSON({ messages, schema, ruleFallback })
    ).rejects.toThrow();
  });
});

describe("chatJSON — OpenAI 相容路徑", () => {
  it("provider=openai 時呼叫 /chat/completions 並回傳解析結果", async () => {
    process.env.LLM_PROVIDER = "openai";
    process.env.OPENAI_BASE_URL = "https://api.openai.test/v1";
    process.env.OPENAI_API_KEY = "sk-test";
    process.env.OPENAI_MODEL = "gpt-test";

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://api.openai.test/v1/chat/completions");
      const headers = (init?.headers ?? {}) as Record<string, string>;
      expect(headers.authorization).toBe("Bearer sk-test");
      return new Response(
        JSON.stringify({
          choices: [
            { message: { content: JSON.stringify({ item: "帆布袋", quantity: 500 }) } },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    const { chatJSON } = await import("./llmProvider");
    const r = await chatJSON({ messages, schema, schemaName: "inquiry", ruleFallback });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(r.provider).toBe("openai");
    expect(r.data).toEqual({ item: "帆布袋", quantity: 500 });
  });

  it("OPENAI_API_KEY 未設定時失敗並退回 rule", async () => {
    process.env.LLM_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "";
    process.env.LLM_RULE_FALLBACK = "true";

    const { chatJSON } = await import("./llmProvider");
    const r = await chatJSON({ messages, schema, ruleFallback });
    expect(r.provider).toBe("rule");
  });
});

describe("chatJSON — rule 路徑", () => {
  it("provider=rule 時直接使用規則式解析", async () => {
    process.env.LLM_PROVIDER = "rule";

    const { chatJSON } = await import("./llmProvider");
    const r = await chatJSON({ messages, schema, ruleFallback });
    expect(r.provider).toBe("rule");
    expect(r.data).toEqual({ _fallback: true });
  });
});
