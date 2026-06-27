/**
 * Business Engine 層
 * -------------------------------------------------------------
 * 核心商業計價邏輯，刻意與 AI 層、Workflow 層解耦。
 * MVP 階段以純函式模組實作，所有輸入/輸出皆為明確型別，
 * 未來可直接抽離為獨立後端微服務（只需把 computeQuote 包成 HTTP endpoint）。
 */

/** 計價引擎設定（可由外部調整，預留階段二可改為從 DB / 環境變數讀取） */
export interface PricingConfig {
  /** 毛利率，預設 0.38 → 售價 = 成本 / (1 - 0.38) = 成本 / 0.62 */
  grossMargin: number;
  /** 營業稅率，預設 0.05 */
  taxRate: number;
  /** 是否啟用數量級距折扣 */
  enableTierDiscount: boolean;
}

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  grossMargin: 0.38,
  taxRate: 0.05,
  enableTierDiscount: true,
};

/** 數量級距折扣表 */
export interface DiscountTier {
  minQty: number;
  factor: number;
  label: string;
}

export const DISCOUNT_TIERS: DiscountTier[] = [
  { minQty: 3000, factor: 0.92, label: "3000 件以上 (8% off)" },
  { minQty: 1000, factor: 0.95, label: "1000-2999 件 (5% off)" },
  { minQty: 500, factor: 0.97, label: "500-999 件 (3% off)" },
  { minQty: 0, factor: 1.0, label: "未滿 500 件 (無折扣)" },
];

export function getDiscountTier(quantity: number): DiscountTier {
  for (const tier of DISCOUNT_TIERS) {
    if (quantity >= tier.minQty) return tier;
  }
  return DISCOUNT_TIERS[DISCOUNT_TIERS.length - 1];
}

export interface PricingInput {
  /** 基礎成本（每件，未稅） */
  baseCost: number;
  /** 印刷/加工費（每件，未稅），若不需印刷可傳 0 */
  printingCost: number;
  /** 是否需要印刷 */
  needPrinting: boolean;
  /** 數量 */
  quantity: number;
}

export interface PricingResult {
  quantity: number;
  /** 單位成本（基礎 + 印刷） */
  unitCost: number;
  /** 毛利率 */
  grossMargin: number;
  /** 折扣前未稅單價 */
  baseUnitPriceExclTax: number;
  /** 折扣係數 */
  discountFactor: number;
  /** 折扣說明 */
  discountLabel: string;
  /** 折扣後未稅單價 */
  unitPriceExclTax: number;
  /** 稅率 */
  taxRate: number;
  /** 含稅單價 */
  unitPriceInclTax: number;
  /** 未稅小計 */
  subtotal: number;
  /** 稅額 */
  taxAmount: number;
  /** 含稅總計 */
  totalInclTax: number;
}

/** 四捨五入到 2 位小數 */
function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * 核心計價函式。
 * 公式：
 *   unitCost           = baseCost (+ printingCost 若需印刷)
 *   baseUnitPriceExcl  = unitCost / (1 - grossMargin)      // 確保 38% 毛利
 *   unitPriceExclTax   = baseUnitPriceExcl * discountFactor // 套用級距折扣
 *   unitPriceInclTax   = unitPriceExclTax * (1 + taxRate)   // 加 5% 營業稅
 *   subtotal           = unitPriceExclTax * quantity
 *   taxAmount          = subtotal * taxRate
 *   totalInclTax       = subtotal + taxAmount
 */
export function computeQuote(
  input: PricingInput,
  config: PricingConfig = DEFAULT_PRICING_CONFIG,
): PricingResult {
  const { baseCost, printingCost, needPrinting, quantity } = input;

  if (quantity <= 0) {
    throw new Error("數量必須大於 0");
  }
  if (baseCost < 0) {
    throw new Error("基礎成本不可為負數");
  }

  const unitCost = round2(baseCost + (needPrinting ? printingCost : 0));
  const divisor = 1 - config.grossMargin;
  if (divisor <= 0) {
    throw new Error("毛利率設定不合法");
  }

  const baseUnitPriceExclTax = round2(unitCost / divisor);

  const tier = config.enableTierDiscount
    ? getDiscountTier(quantity)
    : { minQty: 0, factor: 1.0, label: "未啟用折扣" };

  const unitPriceExclTax = round2(baseUnitPriceExclTax * tier.factor);
  const unitPriceInclTax = round2(unitPriceExclTax * (1 + config.taxRate));
  const subtotal = round2(unitPriceExclTax * quantity);
  const taxAmount = round2(subtotal * config.taxRate);
  const totalInclTax = round2(subtotal + taxAmount);

  return {
    quantity,
    unitCost,
    grossMargin: config.grossMargin,
    baseUnitPriceExclTax,
    discountFactor: tier.factor,
    discountLabel: tier.label,
    unitPriceExclTax,
    taxRate: config.taxRate,
    unitPriceInclTax,
    subtotal,
    taxAmount,
    totalInclTax,
  };
}
