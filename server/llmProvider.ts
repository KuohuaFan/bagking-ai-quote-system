/**
 * 可插拔 LLM 供應商抽象層
 * -------------------------------------------------------------
 * 透過環境變數 LLM_PROVIDER 在以下供應商之間切換，讓本系統不被任何
 * 單一 LLM 綁死，並支援完全地端（on-premise）部署：
 *
 *   - "ollama"  ：地端開源模型（預設）。指向 OLLAMA_BASE_URL，例如 http://localhost:11434
 *   - "openai"  ：OpenAI 相容 API（OpenAI / Azure / 任何相容端點，含多數雲端模型）
 *   - "manus"   ：Manus 平台內建 LLM（僅在 Manus 託管環境可用）
 *   - "rule"    ：純規則式解析，零 LLM，可作為斷網/無模型時的備援
 *
 * 此模組只暴露一個通用函式 `chatJSON()`：傳入 system / user 提示與
 * JSON schema，回傳解析後的物件。各供應商的差異都封裝在內。
 */

export type ChatMessage = { role: "system" | "user"; content: string };

export interface ChatJSONParams {
  messages: ChatMessage[];
  /** 期望輸出的 JSON schema（OpenAI json_schema 格式的 schema 物件） */
  schema: Record<string, unknown>;
  schemaName?: string;
  /** 規則式備援解析器：當 provider=rule，或主供應商失敗且允許 fallback 時使用 */
  ruleFallback?: (userText: string) => Record<string, unknown>;
}

export type LLMProvider = "ollama" | "openai" | "manus" | "rule";

function getProvider(): LLMProvider {
  const p = (process.env.LLM_PROVIDER ?? "ollama").toLowerCase().trim();
  if (p === "ollama" || p === "openai" || p === "manus" || p === "rule") {
    return p;
  }
  return "ollama";
}

/** 是否在主供應商失敗時退回規則式解析（預設開啟，確保系統永不中斷） */
function allowRuleFallback(): boolean {
  return (process.env.LLM_RULE_FALLBACK ?? "true").toLowerCase() !== "false";
}

function stripCodeFence(text: string): string {
  // 移除 ```json ... ``` 或 ``` ... ``` 包裹
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  return text.trim();
}

function extractFirstJsonObject(text: string): string | null {
  const cleaned = stripCodeFence(text);
  const start = cleaned.indexOf("{");
  if (start === -1) return null;
  // 從第一個 { 開始做括號配對，容忍尾端雜訊
  let depth = 0;
  for (let i = start; i < cleaned.length; i++) {
    if (cleaned[i] === "{") depth++;
    else if (cleaned[i] === "}") {
      depth--;
      if (depth === 0) return cleaned.slice(start, i + 1);
    }
  }
  return null;
}

function safeParseJSON(text: string): Record<string, unknown> | null {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    const candidate = extractFirstJsonObject(text);
    if (!candidate) return null;
    try {
      return JSON.parse(candidate) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

/* ----------------------------- Ollama ----------------------------- */
async function chatOllama(
  params: ChatJSONParams
): Promise<Record<string, unknown>> {
  const baseUrl = (
    process.env.OLLAMA_BASE_URL ?? "http://localhost:11434"
  ).replace(/\/$/, "");
  const model = process.env.OLLAMA_MODEL ?? "qwen2.5:7b-instruct";

  // Ollama 原生 /api/chat 支援 format 傳入 JSON schema 以強制結構化輸出
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model,
      messages: params.messages,
      stream: false,
      format: params.schema,
      options: { temperature: 0 },
    }),
  });

  if (!res.ok) {
    throw new Error(
      `Ollama 呼叫失敗：${res.status} ${res.statusText} – ${await res.text()}`
    );
  }

  const data = (await res.json()) as { message?: { content?: string } };
  const content = data.message?.content ?? "";
  const parsed = safeParseJSON(content);
  if (!parsed) throw new Error("Ollama 回應非合法 JSON");
  return parsed;
}

/* ----------------------- OpenAI 相容端點 ----------------------- */
async function chatOpenAICompatible(
  params: ChatJSONParams
): Promise<Record<string, unknown>> {
  const baseUrl = (
    process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1"
  ).replace(/\/$/, "");
  const apiKey = process.env.OPENAI_API_KEY ?? "";
  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  if (!apiKey) throw new Error("OPENAI_API_KEY 未設定");

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: params.messages,
      temperature: 0,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: params.schemaName ?? "structured_output",
          strict: true,
          schema: params.schema,
        },
      },
    }),
  });

  if (!res.ok) {
    throw new Error(
      `OpenAI 相容端點呼叫失敗：${res.status} ${res.statusText} – ${await res.text()}`
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content ?? "";
  const parsed = safeParseJSON(content);
  if (!parsed) throw new Error("OpenAI 相容端點回應非合法 JSON");
  return parsed;
}

/* ------------------------- Manus 內建 LLM ------------------------- */
async function chatManus(
  params: ChatJSONParams
): Promise<Record<string, unknown>> {
  // 延遲載入，避免在非 Manus 環境因缺少設定而報錯
  const { invokeLLM } = await import("./_core/llm");
  const response = await invokeLLM({
    messages: params.messages,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: params.schemaName ?? "structured_output",
        strict: true,
        schema: params.schema,
      },
    },
  });
  const content = response.choices?.[0]?.message?.content;
  if (!content) throw new Error("Manus LLM 未取得回應內容");
  const text = typeof content === "string" ? content : JSON.stringify(content);
  const parsed =
    typeof content === "string"
      ? safeParseJSON(text)
      : (content as unknown as Record<string, unknown>);
  if (!parsed) throw new Error("Manus LLM 回應非合法 JSON");
  return parsed;
}

/**
 * 通用結構化對話：依 LLM_PROVIDER 路由到對應供應商，並在失敗時
 * （若允許）退回規則式解析，確保系統永不因 LLM 不可用而中斷。
 */
export async function chatJSON(
  params: ChatJSONParams
): Promise<{ data: Record<string, unknown>; provider: LLMProvider }> {
  const provider = getProvider();
  const userText =
    params.messages.find(m => m.role === "user")?.content ?? "";

  if (provider === "rule") {
    if (!params.ruleFallback) {
      throw new Error("LLM_PROVIDER=rule 但未提供 ruleFallback 解析器");
    }
    return { data: params.ruleFallback(userText), provider: "rule" };
  }

  try {
    let data: Record<string, unknown>;
    if (provider === "ollama") data = await chatOllama(params);
    else if (provider === "openai") data = await chatOpenAICompatible(params);
    else data = await chatManus(params);
    return { data, provider };
  } catch (err) {
    console.warn(
      `[llmProvider] 供應商 ${provider} 失敗：${(err as Error).message}`
    );
    if (params.ruleFallback && allowRuleFallback()) {
      console.warn("[llmProvider] 退回規則式解析（rule fallback）");
      return { data: params.ruleFallback(userText), provider: "rule" };
    }
    throw err;
  }
}

export { getProvider };
