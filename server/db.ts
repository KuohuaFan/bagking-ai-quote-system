import { and, desc, eq, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { CostItem, costItems, InsertCostItem, InsertQuote, Quote, quotes, InsertUser, users } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

/* ----------------------------- 成本資料庫 ----------------------------- */

/** 取得所有成本資料 */
export async function listCostItems(): Promise<CostItem[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(costItems).orderBy(costItems.itemName);
}

/**
 * 模糊比對：依品項與材質找出最符合的成本資料。
 * 策略：先以品項 LIKE 比對，再優先選材質吻合者；都查不到回傳 null。
 */
export async function findBestCostItem(
  item: string,
  material: string,
): Promise<CostItem | null> {
  const db = await getDb();
  if (!db) return null;
  if (!item) return null;

  // 取出所有品項名稱包含關鍵字（或關鍵字包含品項名稱）的資料
  const candidates = await db
    .select()
    .from(costItems)
    .where(
      or(
        like(costItems.itemName, `%${item}%`),
        like(sql`${item}`, sql`CONCAT('%', ${costItems.itemName}, '%')`),
      ),
    );

  if (candidates.length === 0) {
    // 退而求其次：用較短關鍵字（取前兩字）比對
    const shortKey = item.slice(0, 2);
    if (shortKey) {
      const fallback = await db
        .select()
        .from(costItems)
        .where(like(costItems.itemName, `%${shortKey}%`));
      if (fallback.length === 0) return null;
      return pickByMaterial(fallback, material);
    }
    return null;
  }

  return pickByMaterial(candidates, material);
}

function pickByMaterial(candidates: CostItem[], material: string): CostItem {
  if (material) {
    const matched = candidates.find(
      (c) => c.material.includes(material) || material.includes(c.material),
    );
    if (matched) return matched;
  }
  // 無材質資訊或無吻合：選基礎成本最低者作為入門報價
  return candidates.reduce((min, c) =>
    Number(c.baseCost) < Number(min.baseCost) ? c : min,
  );
}

export async function createCostItem(data: InsertCostItem): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(costItems).values(data);
}

export async function updateCostItem(id: number, data: Partial<InsertCostItem>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(costItems).set(data).where(eq(costItems.id, id));
}

export async function deleteCostItem(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(costItems).where(eq(costItems.id, id));
}

/* ----------------------------- 報價單 ----------------------------- */

/** 產生詢價單號 BK-YYYYMMDD-XXXX */
export async function generateQuoteNo(): Promise<string> {
  const db = await getDb();
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const datePart = `${y}${m}${d}`;
  const prefix = `BK-${datePart}-`;

  let seq = 1;
  if (db) {
    const todays = await db
      .select({ quoteNo: quotes.quoteNo })
      .from(quotes)
      .where(like(quotes.quoteNo, `${prefix}%`));
    seq = todays.length + 1;
  }
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

export async function createQuote(data: InsertQuote): Promise<Quote> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(quotes).values(data);
  const result = await db
    .select()
    .from(quotes)
    .where(eq(quotes.quoteNo, data.quoteNo))
    .limit(1);
  return result[0];
}

export async function getQuoteByNo(quoteNo: string): Promise<Quote | null> {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(quotes).where(eq(quotes.quoteNo, quoteNo)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function getQuoteById(id: number): Promise<Quote | null> {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(quotes).where(eq(quotes.id, id)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function listQuotes(status?: "pending" | "approved" | "rejected"): Promise<Quote[]> {
  const db = await getDb();
  if (!db) return [];
  if (status) {
    return db.select().from(quotes).where(eq(quotes.status, status)).orderBy(desc(quotes.createdAt));
  }
  return db.select().from(quotes).orderBy(desc(quotes.createdAt));
}

export async function reviewQuote(
  id: number,
  status: "approved" | "rejected",
  reviewedBy: string,
  reviewNote?: string,
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(quotes)
    .set({ status, reviewedBy, reviewNote: reviewNote ?? null, reviewedAt: new Date() })
    .where(and(eq(quotes.id, id), eq(quotes.status, "pending")));
}
