# 袋子王 AI 報價系統 — 交付與維運手冊

本交付包含兩條互補的交付路線，共同滿足原徵才廣告所述的「AI 報價系統 MVP（三層解耦架構）」需求。前者可立即上線維運，後者符合原廣告指定的 Dify + n8n + LINE 技術棧、提供可匯入檔案與設定手冊。

> 作者：Manus AI　|　版本：MVP v1.0　|　性質：通用可替換範本（品牌、Logo、成本資料皆可替換）

---

## 一、兩條交付路線總覽

| 路線 | 內容 | 狀態 | 適合對象 |
|---|---|---|---|
| **路線 B：Web 報價系統** | 可上線、可維運的完整網站系統 | ✅ 已部署，立即可用 | 想直接使用、由 Manus 託管維運 |
| **路線 A：原廠規格交付物** | Dify DSL、n8n JSON、System Prompt、RAG 指南、LINE 手冊 | ✅ 可匯入，需填入自有金鑰 | 想用 Dify+n8n+LINE 自建、或交接給第三方工程師 |

兩條路線共用同一套商業邏輯（38% 毛利、5% 營業稅、數量級距折扣）與同一份歷史成本資料，確保結果一致。

---

## 二、三層解耦架構

本系統嚴格依原廣告藍圖採三層解耦設計，每層可獨立升級：

| 層級 | 職責 | 路線 B 對應 | 路線 A 對應 |
|---|---|---|---|
| **AI 層** | 口語意圖解析、結構化 JSON 提取、歷史成本檢索 | `server/aiParser.ts` | Dify 工作流 LLM 節點 + 知識庫 |
| **Workflow 層** | 前後端通訊調度、審核通知、PDF 產出調度 | tRPC 路由 `server/routers.ts` | n8n 兩支工作流 |
| **Business Engine 層** | 毛利計價、營業稅、級距折扣（模組化、預留 API） | `server/businessEngine.ts`（純函式） | Dify Code 節點（獨立） |

> 階段二演進：Business Engine 已封裝為獨立模組，可直接抽離為獨立後端 API，供 Web 與 n8n 共同呼叫，達成「計價邏輯單一真實來源」。

---

## 三、路線 B：Web 報價系統（已上線）

### 功能清單
1. 客戶口語詢價介面（首頁，含範例快捷）
2. AI 意圖解析（嚴格 JSON：品項、材質、數量、規格、是否印刷、客戶名、信心度）
3. 歷史成本資料庫（20 筆種子資料，模糊比對查詢）
4. Business Engine 計價（38% 毛利、5% 稅、500/1000/3000 三級距折扣、MOQ 檢查）
5. 管理員審核後台（待審列表、報價摘要、Approve/Reject、新單 owner 通知）
6. PDF 報價單（品牌 Logo 佔位、品項明細、含稅總價，HTML 列印／下載）
7. 單號查詢頁（查狀態、下載已核准 PDF）
8. 詢價記錄管理（狀態、時間戳、篩選）、成本資料 CRUD

### 操作入口
- 客戶端：首頁輸入需求 → 取得單號 → 「查詢報價」追蹤進度
- 管理員：點「管理員登入」（以系統擁有者帳號登入）→ 進入後台審核、產報價單、管理成本表

### 計價公式（核心）
```
單位成本 = 基礎成本 + (需印刷 ? 印刷加工費 : 0)
未稅售價 = 單位成本 / 0.62           # 確保 38% 毛利
未稅售價 × 折扣係數                   # ≥500:0.97, ≥1000:0.95, ≥3000:0.92
含稅單價 = 未稅售價 × 1.05            # 5% 營業稅
```

### 維運說明
- 託管：本系統由 Manus 平台託管，可於管理介面「Publish」正式發布，並可綁定自有網域。
- 成本資料更新：後台「成本資料庫」頁可直接新增／編輯／刪除品項。
- 品牌替換：`client/src/lib/brand.ts` 可替換公司名稱與 Logo。
- 資料庫：報價單與成本資料存於專案資料庫，可於管理介面檢視。

---

## 四、路線 A：原廠規格交付物（Dify + n8n + LINE）

### 檔案清單

| 檔案 | 說明 |
|---|---|
| `dify/bagking_inquiry_parser.dify.yml` | Dify 工作流（可匯入）：AI 解析 + 計價 Code 節點 |
| `dify/system_prompt.md` | 嚴格 JSON 輸出的 System Prompt 與 JSON Schema |
| `dify/RAG_knowledge_setup.md` | 知識庫（RAG）設定指南（兩種策略） |
| `n8n/bagking_inquiry_main.json` | n8n 詢價主流程（純 n8n 版）：LINE Webhook→Dify→計價→持久化→審核推播 |
| `n8n/bagking_approval_callback.json` | n8n 審核回呼（純 n8n 版）：Approve→查回明細→產 PDF→回傳最初客戶 |
| `n8n/bagking_inquiry_via_webapi.json` | **整合版（推薦）**：LINE→已上線 Web 系統 API，以資料庫為單一真實來源 |
| `docs/LINE_setup_guide.md` | LINE 串接與金鑰設定手冊 |
| `data/historical_cost_data.csv` | 歷史成本資料（RAG 來源／對照表來源） |

### 上線步驟（摘要）
1. 匯入 Dify DSL → 設定模型金鑰 → 發布取得 API Key。
2. 匯入兩支 n8n 工作流 → 設定環境變數（Dify、LINE、PDF 服務金鑰）。
3. 於 LINE Developers Console 設定 Webhook URL、關閉自動回應。
4. 依《LINE 串接與金鑰設定手冊》完成測試。

> 需您本人準備的第三方帳號與金鑰（LINE 官方帳號、Dify、n8n、HTML→PDF 服務）已在手冊中完整列出。無法代為註冊的部分僅限「帳號申請與金鑰授權」，其餘流程與檔案均已備妥。

---

## 五、驗收

完整對照請見 `docs/acceptance_checklist.md`，逐項對應原廣告 AC 1–4 與您追加的需求 5–8，並標示兩條路線的實現狀態與驗收方式。

---

## 六、目錄結構

```
bagking_delivery/
├── README.md                       # 本文件（總交接手冊）
├── dify/
│   ├── bagking_inquiry_parser.dify.yml
│   ├── system_prompt.md
│   └── RAG_knowledge_setup.md
├── n8n/
│   ├── bagking_inquiry_main.json
│   └── bagking_approval_callback.json
├── docs/
│   ├── LINE_setup_guide.md
│   └── acceptance_checklist.md
└── data/
    └── historical_cost_data.csv
```
