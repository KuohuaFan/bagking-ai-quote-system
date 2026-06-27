import { decimal, int, json, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * 歷史成本資料表 (Business Engine 層的查表來源 / RAG 對應)
 */
export const costItems = mysqlTable("cost_items", {
  id: int("id").autoincrement().primaryKey(),
  /** 品項名稱，例如「環保購物袋」 */
  itemName: varchar("itemName", { length: 128 }).notNull(),
  /** 材質，例如「不織布」 */
  material: varchar("material", { length: 128 }).notNull(),
  /** 基礎成本（每件，未稅） */
  baseCost: decimal("baseCost", { precision: 10, scale: 2 }).notNull(),
  /** 印刷/加工費（每件，未稅） */
  printingCost: decimal("printingCost", { precision: 10, scale: 2 }).notNull().default("0"),
  /** 起訂量 (MOQ) */
  moq: int("moq").notNull().default(1),
  /** 備註 */
  note: text("note"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type CostItem = typeof costItems.$inferSelect;
export type InsertCostItem = typeof costItems.$inferInsert;

/**
 * 詢價/報價單表
 */
export const quotes = mysqlTable("quotes", {
  id: int("id").autoincrement().primaryKey(),
  /** 對外顯示的詢價單號，例如 BK-20260627-0001 */
  quoteNo: varchar("quoteNo", { length: 32 }).notNull().unique(),
  /** 客戶原始口語輸入 */
  rawInput: text("rawInput").notNull(),
  /** 客戶名稱（選填） */
  customerName: varchar("customerName", { length: 128 }),
  /** 客戶聯絡方式（選填） */
  customerContact: varchar("customerContact", { length: 256 }),
  /** AI 解析出的品項 */
  parsedItem: varchar("parsedItem", { length: 128 }),
  /** AI 解析出的材質 */
  parsedMaterial: varchar("parsedMaterial", { length: 128 }),
  /** 數量 */
  quantity: int("quantity"),
  /** 特殊規格，JSON 陣列字串，例如 ["印Logo"] */
  specs: json("specs"),
  /** 是否需要印刷 */
  needPrinting: int("needPrinting").notNull().default(0),
  /** 對應到的成本資料 id（模糊比對結果） */
  matchedCostItemId: int("matchedCostItemId"),
  /** 單位基礎成本（含加工） */
  unitCost: decimal("unitCost", { precision: 10, scale: 2 }),
  /** 未稅建議單價（套折扣後） */
  unitPriceExclTax: decimal("unitPriceExclTax", { precision: 10, scale: 2 }),
  /** 含稅建議單價 */
  unitPriceInclTax: decimal("unitPriceInclTax", { precision: 10, scale: 2 }),
  /** 折扣係數 */
  discountFactor: decimal("discountFactor", { precision: 5, scale: 3 }),
  /** 未稅小計 */
  subtotal: decimal("subtotal", { precision: 12, scale: 2 }),
  /** 稅額 */
  taxAmount: decimal("taxAmount", { precision: 12, scale: 2 }),
  /** 含稅總計 */
  totalInclTax: decimal("totalInclTax", { precision: 12, scale: 2 }),
  /** 完整計價明細 JSON（保留引擎輸出） */
  pricingDetail: json("pricingDetail"),
  /** 狀態 */
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  /** 審核人 openId */
  reviewedBy: varchar("reviewedBy", { length: 64 }),
  /** 審核備註 / 拒絕原因 */
  reviewNote: text("reviewNote"),
  /** 審核時間 */
  reviewedAt: timestamp("reviewedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Quote = typeof quotes.$inferSelect;
export type InsertQuote = typeof quotes.$inferInsert;
