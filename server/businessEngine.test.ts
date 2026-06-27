import { describe, expect, it } from "vitest";
import {
  computeQuote,
  getDiscountTier,
  DEFAULT_PRICING_CONFIG,
} from "./businessEngine";

describe("businessEngine.computeQuote", () => {
  it("38% 毛利：未稅售價 = 成本 / 0.62", () => {
    // 環保袋 基礎成本 14，不印刷，數量 100（無折扣）
    const r = computeQuote({ baseCost: 14, printingCost: 3, needPrinting: false, quantity: 100 });
    expect(r.unitCost).toBe(14);
    // 14 / 0.62 = 22.58
    expect(r.baseUnitPriceExclTax).toBeCloseTo(22.58, 2);
    expect(r.discountFactor).toBe(1.0);
    expect(r.unitPriceExclTax).toBeCloseTo(22.58, 2);
  });

  it("含稅單價 = 未稅 × 1.05", () => {
    const r = computeQuote({ baseCost: 14, printingCost: 0, needPrinting: false, quantity: 100 });
    expect(r.unitPriceInclTax).toBeCloseTo(r.unitPriceExclTax * 1.05, 2);
    expect(r.taxRate).toBe(0.05);
  });

  it("需印刷時，單位成本包含印刷加工費", () => {
    const r = computeQuote({ baseCost: 14, printingCost: 3, needPrinting: true, quantity: 100 });
    expect(r.unitCost).toBe(17);
    // 17 / 0.62 = 27.42
    expect(r.baseUnitPriceExclTax).toBeCloseTo(27.42, 2);
  });

  it("數量級距折扣：1000 件套用 5% off", () => {
    const r = computeQuote({ baseCost: 14, printingCost: 3, needPrinting: true, quantity: 1000 });
    expect(r.discountFactor).toBe(0.95);
    // baseUnitPriceExclTax 27.42 * 0.95 = 26.05
    expect(r.unitPriceExclTax).toBeCloseTo(26.05, 1);
  });

  it("數量級距折扣：3000 件以上套用 8% off", () => {
    const r = computeQuote({ baseCost: 14, printingCost: 3, needPrinting: true, quantity: 3000 });
    expect(r.discountFactor).toBe(0.92);
  });

  it("小計、稅額、總計計算一致", () => {
    const r = computeQuote({ baseCost: 20, printingCost: 0, needPrinting: false, quantity: 500 });
    expect(r.subtotal).toBeCloseTo(r.unitPriceExclTax * 500, 1);
    expect(r.taxAmount).toBeCloseTo(r.subtotal * 0.05, 1);
    expect(r.totalInclTax).toBeCloseTo(r.subtotal + r.taxAmount, 1);
  });

  it("數量為 0 時拋錯", () => {
    expect(() => computeQuote({ baseCost: 10, printingCost: 0, needPrinting: false, quantity: 0 })).toThrow();
  });

  it("基礎成本為負時拋錯", () => {
    expect(() => computeQuote({ baseCost: -1, printingCost: 0, needPrinting: false, quantity: 10 })).toThrow();
  });

  it("可關閉級距折扣", () => {
    const r = computeQuote(
      { baseCost: 14, printingCost: 0, needPrinting: false, quantity: 5000 },
      { ...DEFAULT_PRICING_CONFIG, enableTierDiscount: false },
    );
    expect(r.discountFactor).toBe(1.0);
  });
});

describe("businessEngine.getDiscountTier", () => {
  it("依數量回傳正確級距", () => {
    expect(getDiscountTier(100).factor).toBe(1.0);
    expect(getDiscountTier(500).factor).toBe(0.97);
    expect(getDiscountTier(1000).factor).toBe(0.95);
    expect(getDiscountTier(3000).factor).toBe(0.92);
    expect(getDiscountTier(99999).factor).toBe(0.92);
  });
});
