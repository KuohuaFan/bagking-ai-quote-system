import { describe, expect, it } from "vitest";
import { ruleParseInquiry } from "./ruleParser";

describe("ruleParseInquiry（零 LLM 規則式解析）", () => {
  it("解析「我要訂製環保袋 1000 個，要印 Logo」", () => {
    const r = ruleParseInquiry("我要訂製環保袋 1000 個，要印 Logo");
    expect(r.item).toBe("環保購物袋");
    expect(r.quantity).toBe(1000);
    expect(r.needPrinting).toBe(true);
    expect(r.specs).toContain("印Logo");
  });

  it("解析帆布托特包＋雙面印刷＋公司名", () => {
    const r = ruleParseInquiry("想做 500 個帆布托特包，雙面印刷，我是大誠公司");
    expect(r.item).toBe("托特包");
    expect(r.material).toBe("帆布");
    expect(r.quantity).toBe(500);
    expect(r.specs).toContain("雙面印刷");
    expect(r.customerName).toBe("大誠公司");
  });

  it("支援中文數字（一千）", () => {
    const r = ruleParseInquiry("我想訂一千個不織布購物袋");
    expect(r.quantity).toBe(1000);
    expect(r.material).toBe("不織布");
  });

  it("支援中文數字（兩萬）", () => {
    const r = ruleParseInquiry("便當袋兩萬個");
    expect(r.item).toBe("便當袋");
    expect(r.quantity).toBe(20000);
  });

  it("保溫袋鋁箔內裡", () => {
    const r = ruleParseInquiry("保溫便當袋 300 個，鋁箔內裡");
    expect(r.quantity).toBe(300);
    expect(r.specs).toContain("鋁箔內裡");
  });

  it("無法判斷數量時回傳 0 且信心度偏低", () => {
    const r = ruleParseInquiry("你好，想問一下價格");
    expect(r.quantity).toBe(0);
    expect(r.confidence).toBeLessThanOrEqual(0.6);
  });

  it("數字含千分位逗號", () => {
    const r = ruleParseInquiry("環保袋 2,000 個");
    expect(r.quantity).toBe(2000);
  });
});
