/**
 * 規則式詢價解析器（零 LLM 備援）
 * -------------------------------------------------------------
 * 當 LLM_PROVIDER=rule，或主供應商不可用且允許 fallback 時使用。
 * 以關鍵字與正規表示式抽取品項、材質、數量、規格。準確度低於 LLM，
 * 但完全不需任何模型，可在斷網或無 GPU 的地端環境作為保底方案。
 */

const ITEM_KEYWORDS: Array<{ keys: string[]; name: string }> = [
  { keys: ["環保袋", "環保購物袋", "購物袋"], name: "環保購物袋" },
  { keys: ["紙袋", "手提紙袋"], name: "手提紙袋" },
  { keys: ["保溫袋", "保冷袋"], name: "保溫袋" },
  { keys: ["後背包", "背包"], name: "後背包" },
  { keys: ["束口袋"], name: "束口袋" },
  { keys: ["化妝包"], name: "化妝包" },
  { keys: ["筆袋"], name: "筆袋" },
  { keys: ["便當袋"], name: "便當袋" },
  { keys: ["推車袋", "購物推車袋"], name: "購物推車袋" },
  { keys: ["電腦包", "筆電包"], name: "電腦包" },
  { keys: ["酒袋"], name: "酒袋" },
  { keys: ["旅行收納", "收納袋"], name: "旅行收納袋" },
  { keys: ["零錢包"], name: "零錢包" },
  { keys: ["托特包", "tote"], name: "托特包" },
];

const MATERIAL_KEYWORDS = [
  "不織布",
  "棉布",
  "帆布",
  "牛皮紙",
  "尼龍",
  "牛津布",
  "皮革",
  "PP",
];

const PRINT_KEYWORDS = ["印", "logo", "圖案", "印刷", "燙金", "網印"];

const CN_NUM: Record<string, number> = {
  零: 0,
  一: 1,
  二: 2,
  兩: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

/** 解析中文數字（支援百/千/萬，涵蓋常見詢價量級） */
function parseChineseNumber(s: string): number | null {
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  let total = 0;
  let section = 0;
  let current = 0;
  for (const ch of s) {
    if (CN_NUM[ch] !== undefined) {
      current = CN_NUM[ch];
    } else if (ch === "十") {
      section += (current || 1) * 10;
      current = 0;
    } else if (ch === "百") {
      section += (current || 1) * 100;
      current = 0;
    } else if (ch === "千") {
      section += (current || 1) * 1000;
      current = 0;
    } else if (ch === "萬") {
      total += (section + current) * 10000;
      section = 0;
      current = 0;
    }
  }
  const result = total + section + current;
  return result > 0 ? result : null;
}

function extractQuantity(text: string): number {
  // 先抓阿拉伯數字（可能含千分位逗號）
  const arabic = text.match(/(\d[\d,]*)\s*(個|件|只|份|pcs|pc)?/i);
  if (arabic) {
    const n = parseInt(arabic[1].replace(/,/g, ""), 10);
    if (Number.isFinite(n) && n > 0) return n;
  }
  // 再抓中文數字（例：一千、五百、兩萬）
  const cn = text.match(/([零一二兩三四五六七八九十百千萬]+)\s*(個|件|只|份)/);
  if (cn) {
    const n = parseChineseNumber(cn[1]);
    if (n) return n;
  }
  return 0;
}

export interface RuleParsedInquiry {
  item: string;
  material: string;
  quantity: number;
  specs: string[];
  needPrinting: boolean;
  customerName: string;
  confidence: number;
}

export function ruleParseInquiry(rawInput: string): RuleParsedInquiry {
  const text = String(rawInput || "");
  const lower = text.toLowerCase();

  let item = "";
  for (const entry of ITEM_KEYWORDS) {
    if (entry.keys.some(k => lower.includes(k.toLowerCase()))) {
      item = entry.name;
      break;
    }
  }

  let material = "";
  for (const m of MATERIAL_KEYWORDS) {
    if (text.includes(m)) {
      material = m;
      break;
    }
  }

  const quantity = extractQuantity(text);

  const needPrinting = PRINT_KEYWORDS.some(k => lower.includes(k.toLowerCase()));

  const specs: string[] = [];
  if (needPrinting) {
    if (lower.includes("logo")) specs.push("印Logo");
    else specs.push("印刷");
  }
  if (text.includes("雙面")) specs.push("雙面印刷");
  if (text.includes("加大") || text.includes("大尺寸")) specs.push("加大尺寸");
  if (text.includes("鋁箔")) specs.push("鋁箔內裡");

  // 嘗試抓「我是XX公司 / XX企業」
  let customerName = "";
  const nameMatch = text.match(/我是([^\s，,。]{2,12}(公司|企業|工作室|商行|行|社))/);
  if (nameMatch) customerName = nameMatch[1];

  // 信心度：依抓到的欄位完整度估算
  let filled = 0;
  if (item) filled++;
  if (quantity > 0) filled++;
  if (material) filled++;
  if (specs.length > 0) filled++;
  const confidence = Math.min(0.3 + filled * 0.15, 0.75);

  return {
    item,
    material,
    quantity,
    specs,
    needPrinting,
    customerName,
    confidence,
  };
}
