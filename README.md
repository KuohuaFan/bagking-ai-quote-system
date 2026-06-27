# 袋子王 AI 報價系統（BagKing AI Quote System）

[![CI](https://github.com/KuohuaFan/bagking-ai-quote-system/actions/workflows/ci.yml/badge.svg)](https://github.com/KuohuaFan/bagking-ai-quote-system/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

> English version: [README.en.md](./README.en.md)

一套開源、可**完全地端部署**的包袋產品 AI 智慧詢報價系統。客戶以口語方式提出詢價需求，系統自動解析、依「38% 毛利 + 5% 營業稅 + 數量級距折扣」計價，經管理員審核後產出正式報價單。

採三層解耦架構，AI 解析層**可插拔**，不被任何單一 LLM 綁死——可在地端開源模型（Ollama）、雲端 API（OpenAI 相容）、或純規則式之間自由切換。

授權：MIT。

---

## 功能特色

本系統實作完整的詢價到報價流程。客戶在前端以自然語言輸入需求（例如「我要訂製環保袋 1000 個，要印 Logo」），AI 解析層將其結構化為品項、材質、數量、特殊規格等欄位；系統據此對歷史成本資料表做模糊比對，再由計價引擎依公式算出未稅與含稅報價，並支援數量級距折扣。所有詢價進入管理員後台等待審核，核准後客戶可憑單號查詢狀態並列印／下載正式報價單。後台另提供成本資料表的維護（CRUD）與所有詢價記錄的瀏覽。

| 功能 | 說明 |
|---|---|
| 口語詢價 | 前端自然語言輸入，附範例提示 |
| AI 意圖解析 | 結構化輸出品項／材質／數量／規格／是否印刷／客戶名 |
| 成本資料庫 | 內建包袋成本表，支援品項＋材質模糊比對 |
| 計價引擎 | 未稅 = 基礎成本 / 0.62（38% 毛利）；含稅 = 未稅 × 1.05；數量級距折扣 |
| 管理員審核 | 待審清單、核准／退件、審核備註 |
| 報價單 | 含品牌抬頭、品項明細、含稅總價，可列印／另存 PDF |
| 單號查詢 | 客戶憑單號查狀態、下載已核准報價單 |
| 詢價記錄 | 後台瀏覽全部記錄與狀態、時間戳 |

---

## 架構：三層解耦

```
┌─────────────────────────────────────────────────────────────┐
│  前端（React + Vite + Tailwind）                              │
│  客戶詢價 / 單號查詢 / 管理員後台 / 報價單列印                 │
└───────────────┬─────────────────────────────────────────────┘
                │ tRPC over HTTP
┌───────────────▼─────────────────────────────────────────────┐
│  Workflow / API 層（Express + tRPC）                          │
│  詢價提交、審核、查詢、成本表維護                              │
└───────┬───────────────────────────┬─────────────────────────┘
        │                           │
┌───────▼─────────┐       ┌─────────▼──────────────────────────┐
│  AI 解析層       │       │  Business Engine 計價層             │
│  （可插拔 LLM）  │       │  38% 毛利 / 5% 稅 / 級距折扣        │
│  ollama/openai/  │       │  與資料庫解耦、純函式、易測試       │
│  manus/rule      │       └─────────┬──────────────────────────┘
└──────────────────┘                 │
                          ┌──────────▼──────────┐
                          │  MySQL（成本表/報價）│
                          └─────────────────────┘
```

AI 解析層（`server/aiParser.ts` + `server/llmProvider.ts`）與計價層（`server/businessEngine.ts`）皆為獨立模組，可單獨測試、替換或抽離成獨立服務。

---

## 可插拔的 LLM：不被任何模型綁死

透過環境變數 `LLM_PROVIDER` 切換解析來源：

| `LLM_PROVIDER` | 來源 | 地端程度 | 備註 |
|---|---|---|---|
| `ollama`（預設） | 地端開源模型（Llama 3 / Qwen / Mistral…） | **全地端** | 資料完全不外流，需一台可跑模型的機器 |
| `openai` | OpenAI 相容 API | 半地端 | 程式在自家、模型在雲端，最省資源 |
| `manus` | Manus 平台內建 LLM | 託管 | 僅在 Manus 環境可用 |
| `rule` | 純規則式（關鍵字／正規） | 全地端、零模型 | 無需任何 LLM，準確度較低，可當斷網備援 |

此外 `LLM_RULE_FALLBACK=true`（預設）會在主供應商失敗時自動退回規則式解析，**確保系統永不因 LLM 不可用而中斷**。

---

## 快速開始（地端，Docker 一鍵部署）

需求：已安裝 Docker 與 Docker Compose。

```bash
# 1. 取得程式碼
git clone https://github.com/KuohuaFan/bagking-ai-quote-system.git
cd bagking-ai-quote-system

# 2. 準備環境變數
cp env.example.txt .env
#   視需要編輯 .env（至少改 JWT_SECRET；預設用地端 Ollama）

# 3. 啟動（app + mysql + ollama）
docker compose up -d --build

# 4. 首次需下載一個 Ollama 模型（約數 GB，依模型而定）
docker compose exec ollama ollama pull qwen2.5:7b-instruct

# 5. 開啟瀏覽器
#   http://localhost:3000
```

資料表與 20 筆成本種子資料會在 app 啟動時由 `scripts/init-db.mjs` 自動建立（idempotent，重複啟動不會重灌）。

### 想用雲端 API 而非地端模型？

把 `.env` 改成：

```bash
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-xxxx
OPENAI_MODEL=gpt-4o-mini
```

重啟 `docker compose up -d` 即可，無需改任何程式碼。

---

## 本機開發（不使用 Docker）

```bash
corepack enable
pnpm install

# 準備一個 MySQL，並在 .env 設定 DATABASE_URL
cp env.example.txt .env

# 套用資料表與種子
node scripts/init-db.mjs

# 啟動開發伺服器
pnpm dev
```

常用指令：

| 指令 | 說明 |
|---|---|
| `pnpm dev` | 開發模式（熱更新） |
| `pnpm build` | 建置前後端 |
| `pnpm start` | 執行建置後的 production 版 |
| `pnpm test` | 執行 vitest 測試 |
| `pnpm check` | TypeScript 型別檢查 |

---

## 計價公式

```
基礎成本     = 成本表.基礎成本 + (需印刷 ? 成本表.印刷加工費 : 0)
未稅建議單價 = 基礎成本 / 0.62            # 確保 38% 毛利
折扣後未稅   = 未稅建議單價 × 折扣係數     # 依數量級距
含稅單價     = 折扣後未稅 × 1.05          # 5% 營業稅
含稅總計     = 折扣後未稅 × 數量 × 1.05
```

數量級距折扣（可於 `server/businessEngine.ts` 調整）：500–999 件 3%、1000–2999 件 5%、3000–4999 件 6.5%、5000 件以上 8%。

---

## 專案結構

```
client/           前端（React + Tailwind + shadcn/ui）
  src/pages/       詢價首頁、結果頁、查詢頁、管理員後台
server/
  aiParser.ts      AI 解析層（呼叫可插拔供應商）
  llmProvider.ts   可插拔 LLM 供應商（ollama/openai/manus/rule）
  ruleParser.ts    規則式零 LLM 解析器
  businessEngine.ts 計價引擎（純函式、易測試）
  db.ts            資料庫查詢 helper
  routers.ts       tRPC API（詢價/審核/查詢/成本表）
drizzle/schema.ts  資料表定義
scripts/init-db.mjs 地端資料庫初始化＋種子
docker-compose.yml  地端一鍵部署（app + mysql + ollama）
```

---

## 身分驗證說明（地端注意事項）

此專案前身在 Manus 平台運行時，「使用者／管理員登入」使用 Manus OAuth。**完全地端部署時，請替換為您自有的身分驗證機制**（例如帳號密碼、公司 SSO、或 Keycloak 等），相關進入點集中在 `server/_core/`。AI 解析與計價核心皆已可完全地端，與身分驗證解耦。

> 若您僅在內網／單機試用，也可先暫時放寬後台權限驗證，待正式上線再接上正規身分驗證。

---

## 進階：搭配 LINE / Dify / n8n（原廠通路版）

若需把 LINE 官方帳號當作客戶入口、以 Dify＋n8n 編排流程，本專案另附對應的可匯入工作流與設定手冊（Dify DSL、n8n workflow JSON、System Prompt、RAG 指南、LINE 串接手冊）。整合版工作流可直接呼叫本系統 API，以資料庫為單一真實來源。詳見 `delivery/` 目錄（如隨附）。

---

## 授權

MIT License，詳見 [LICENSE](./LICENSE)。
