/**
 * 地端資料庫初始化腳本（idempotent）
 * ---------------------------------------------------------------------------
 * 1. 依 schema 建立資料表（IF NOT EXISTS）
 * 2. 若 cost_items 為空，從 scripts/seed_cost_data.csv 匯入種子資料
 *
 * 在 docker-compose 的 app 啟動指令中會先執行本檔，再啟動伺服器。
 * 也可手動執行：node scripts/init-db.mjs
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import mysql from "mysql2/promise";

const __dirname = dirname(fileURLToPath(import.meta.url));

const DDL = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    openId VARCHAR(64) NOT NULL UNIQUE,
    name TEXT,
    email VARCHAR(320),
    loginMethod VARCHAR(64),
    role ENUM('user','admin') NOT NULL DEFAULT 'user',
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    lastSignedIn TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS cost_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    itemName VARCHAR(128) NOT NULL,
    material VARCHAR(128) NOT NULL,
    baseCost DECIMAL(10,2) NOT NULL,
    printingCost DECIMAL(10,2) NOT NULL DEFAULT 0,
    moq INT NOT NULL DEFAULT 1,
    note TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS quotes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    quoteNo VARCHAR(32) NOT NULL UNIQUE,
    rawInput TEXT NOT NULL,
    customerName VARCHAR(128),
    customerContact VARCHAR(256),
    parsedItem VARCHAR(128),
    parsedMaterial VARCHAR(128),
    quantity INT,
    specs JSON,
    needPrinting INT NOT NULL DEFAULT 0,
    matchedCostItemId INT,
    unitCost DECIMAL(10,2),
    unitPriceExclTax DECIMAL(10,2),
    unitPriceInclTax DECIMAL(10,2),
    discountFactor DECIMAL(5,3),
    subtotal DECIMAL(12,2),
    taxAmount DECIMAL(12,2),
    totalInclTax DECIMAL(12,2),
    pricingDetail JSON,
    status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
    reviewedBy VARCHAR(64),
    reviewNote TEXT,
    reviewedAt TIMESTAMP NULL,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
];

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  lines.shift(); // 去掉表頭
  return lines
    .filter(Boolean)
    .map(line => {
      const [itemName, material, baseCost, printingCost, moq, note] =
        line.split(",");
      return {
        itemName,
        material,
        baseCost: Number(baseCost),
        printingCost: Number(printingCost),
        moq: Number(moq),
        note: note ?? "",
      };
    });
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("[init-db] 缺少 DATABASE_URL，略過初始化");
    process.exit(0);
  }

  let conn;
  // 等待資料庫就緒（最多重試 30 次）
  for (let i = 0; i < 30; i++) {
    try {
      conn = await mysql.createConnection(url);
      break;
    } catch (e) {
      console.log(`[init-db] 等待資料庫就緒... (${i + 1}/30)`);
      await new Promise(r => setTimeout(r, 2000));
    }
  }
  if (!conn) {
    console.error("[init-db] 無法連線資料庫");
    process.exit(1);
  }

  for (const ddl of DDL) {
    await conn.query(ddl);
  }
  console.log("[init-db] 資料表已就緒");

  const [rows] = await conn.query("SELECT COUNT(*) AS c FROM cost_items");
  if (rows[0].c === 0) {
    const csv = readFileSync(join(__dirname, "seed_cost_data.csv"), "utf-8");
    const items = parseCsv(csv);
    for (const it of items) {
      await conn.query(
        "INSERT INTO cost_items (itemName, material, baseCost, printingCost, moq, note) VALUES (?,?,?,?,?,?)",
        [it.itemName, it.material, it.baseCost, it.printingCost, it.moq, it.note]
      );
    }
    console.log(`[init-db] 已匯入 ${items.length} 筆成本種子資料`);
  } else {
    console.log(`[init-db] cost_items 已有 ${rows[0].c} 筆，略過種子匯入`);
  }

  await conn.end();
  console.log("[init-db] 初始化完成");
}

main().catch(err => {
  console.error("[init-db] 失敗：", err);
  process.exit(1);
});
