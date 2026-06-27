/**
 * AI 層
 * -------------------------------------------------------------
 * 負責把客戶口語化詢價需求解析成嚴格結構化 JSON。
 * 與 Business Engine、Workflow 層解耦：本模組只負責「理解語意」，
 * 不做任何計價或資料庫查詢。
 *
 * LLM 供應商可插拔：透過環境變數 LLM_PROVIDER 切換
 * （ollama 全地端 / openai 雲端 / manus 內建 / rule 純規則），
 * 詳見 server/llmProvider.ts。本系統因此不被任何單一 LLM 綁死，
 * 並可完全地端（on-premise）部署。
 */
import { chatJSON } from "./llmProvider";
import { ruleParseInquiry } from "./ruleParser";

export interface ParsedInquiry {
  /** 品項名稱，盡量對應常見包袋類別，例如「環保購物袋」 */
  item: string;
  /** 材質，若未提及則為空字串 */
  material: string;
  /** 數量，若無法判斷則為 0 */
  quantity: number;
  /** 特殊規格列表，例如 ["印Logo", "雙面印刷"] */
  specs: string[];
  /** 是否需要印刷加工 */
  needPrinting: boolean;
  /** 客戶名稱，若提及則填入，否則空字串 */
  customerName: string;
  /** 解析信心度 0-1 */
  confidence: number;
}

const SYSTEM_PROMPT = `你是「袋子王」包袋製造商的 AI 詢價解析助理。
你的唯一任務是把客戶的口語化詢價需求，解析成嚴格的結構化 JSON。

規則：
1. item：判斷客戶想要的包袋品項。常見品項包含：環保購物袋、手提紙袋、保溫袋、後背包、束口袋、化妝包、筆袋、便當袋、購物推車袋、電腦包、酒袋、旅行收納袋、零錢包、托特包。請選最接近的標準品項名稱；若客戶說「環保袋」請對應為「環保購物袋」。
2. material：若客戶有提到材質（如不織布、棉布、帆布、牛皮紙、尼龍、牛津布等）就填入，否則填空字串。
3. quantity：解析數量（整數）。若客戶說「一千個」請轉成 1000。無法判斷時填 0。
4. specs：把特殊需求（印Logo、特殊材質、雙面印刷、加大尺寸、特殊顏色等）放入字串陣列。沒有就給空陣列。
5. needPrinting：只要客戶提到印刷、印Logo、印圖案等就為 true，否則 false。
6. customerName：若客戶自報公司或姓名就填入，否則空字串。
7. confidence：你對這次解析的整體信心度（0 到 1）。資訊越完整越高。

務必只輸出符合 schema 的 JSON，不要附加任何解釋文字。`;

const INQUIRY_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    item: { type: "string", description: "標準包袋品項名稱" },
    material: { type: "string", description: "材質，無則空字串" },
    quantity: { type: "integer", description: "數量，無法判斷填 0" },
    specs: {
      type: "array",
      items: { type: "string" },
      description: "特殊規格列表",
    },
    needPrinting: { type: "boolean", description: "是否需要印刷" },
    customerName: { type: "string", description: "客戶名稱，無則空字串" },
    confidence: { type: "number", description: "解析信心度 0-1" },
  },
  required: [
    "item",
    "material",
    "quantity",
    "specs",
    "needPrinting",
    "customerName",
    "confidence",
  ],
  additionalProperties: false,
};

export async function parseInquiry(rawInput: string): Promise<ParsedInquiry> {
  const { data } = await chatJSON({
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: rawInput },
    ],
    schema: INQUIRY_SCHEMA,
    schemaName: "parsed_inquiry",
    ruleFallback: (userText: string) =>
      ruleParseInquiry(userText) as unknown as Record<string, unknown>,
  });

  const parsed = data as unknown as ParsedInquiry;

  // 防禦性處理
  return {
    item: parsed.item || "",
    material: parsed.material || "",
    quantity: Number.isFinite(parsed.quantity)
      ? Math.max(0, Math.floor(parsed.quantity))
      : 0,
    specs: Array.isArray(parsed.specs) ? parsed.specs : [],
    needPrinting: Boolean(parsed.needPrinting),
    customerName: parsed.customerName || "",
    confidence: Number.isFinite(parsed.confidence) ? parsed.confidence : 0.5,
  };
}
