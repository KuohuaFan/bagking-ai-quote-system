# 驗收對照表（Acceptance Criteria Checklist）

本表逐項對照原徵才廣告所列的 MVP 核心功能與驗收標準（AC），並標示兩條交付路線各自的實現狀態。路線 B 為已上線、可立即操作驗收的 Web 系統；路線 A 為符合原廣告技術棧（Dify + n8n + LINE）的可匯入交付物。

## 一、核心功能驗收（對照原廣告 AC 1–4）

| 編號 | 原廣告功能與驗收標準 | 路線 B（Web 系統） | 路線 A（Dify/n8n/LINE） | 驗收方式 |
|---|---|---|---|---|
| AC 1 | 前端詢價解析：客戶以口語輸入需求 | ✅ 首頁口語輸入框 + 範例快捷 | ✅ LINE 官方帳號文字輸入 | 輸入「環保袋 1000 個要印 Logo」 |
| AC 2 | AI 意圖解析並輸出嚴格 JSON | ✅ `aiParser.ts`，固定 7 欄位 JSON | ✅ Dify LLM 節點 + JSON Schema | 檢視解析結果 7 欄位完整 |
| AC 2 | RAG 檢索歷史成本 CSV | ✅ DB 模糊比對（同義詞＋最低成本回退） | ✅ 內建對照表（預設）／RAG 知識庫（選用） | 比對品項成本正確 |
| AC 2 | 計價：未稅 = 成本 / 0.62（38% 毛利） | ✅ `businessEngine.ts` | ✅ Dify Code 節點 | 單元測試 10 項通過 |
| AC 2 | 含稅 = 未稅 × 1.05 | ✅ | ✅ | 計算結果核對 |
| AC 2 | 數量級距折扣 | ✅ 500/1000/3000 三級距 | ✅ 同邏輯 | 不同數量試算 |
| AC 3 | 內部審核機制：推播管理員含審核按鈕 | ✅ 後台待審列表 + Approve/Reject；新單發 owner 通知 | ✅ LINE Push + Confirm 模板按鈕 | 管理員操作審核 |
| AC 4 | 自動生成報價單：Approve 後產 PDF | ✅ HTML 列印 / 下載 PDF（含 Logo 佔位、明細、含稅總價） | ✅ HTML→PDF 服務 + LINE 回傳客戶 | 核准後檢視 PDF |
| AC 4 | 報價單回傳最初詢價客戶 | ✅ 客戶以單號查詢並下載 | ✅ LINE Push 回傳 PDF 連結 | 客戶端取得報價單 |

## 二、延伸功能（您追加的需求 5–8）

| 編號 | 功能 | 路線 B 狀態 | 說明 |
|---|---|---|---|
| 5 | 管理員審核後台（待審列表、摘要、Approve/Reject） | ✅ | `/admin/pending` |
| 6 | PDF 報價單（Logo 佔位、明細、含稅總價） | ✅ | `QuotationDocument.tsx` |
| 7 | 單號查詢頁（查狀態、下載已核准 PDF） | ✅ | `/track` |
| 8 | 詢價記錄管理（狀態、時間戳） | ✅ | `/admin/quotes` |

## 三、架構與工程要求（對照原廣告「三層解耦」）

| 要求 | 實現狀態 | 說明 |
|---|---|---|
| AI 層（Dify） | ✅ 路線 A 提供 Dify DSL；路線 B 以 `aiParser.ts` 對應 | 解析職責獨立 |
| Workflow 層（n8n） | ✅ 路線 A 提供兩支 n8n JSON；路線 B 以 tRPC 路由對應 | 通訊調度獨立 |
| Business Engine 層（模組化、預留 API） | ✅ `businessEngine.ts` 為純函式模組；Dify 為獨立 Code 節點 | 計價邏輯集中、可單獨抽離 |
| 階段二可獨立升級 | ✅ | 計價引擎可直接抽離為獨立後端 API |

## 四、品質保證

| 項目 | 狀態 |
|---|---|
| 計價引擎單元測試（vitest） | ✅ 10 項通過 |
| 端到端實測（解析→計價→存檔→查詢） | ✅ 通過 |
| TypeScript 型別檢查 | ✅ 無錯誤 |
| 生產建置（pnpm build） | ✅ 通過 |

## 五、路線 A 交付物強化與實測

| 項目 | 狀態 | 說明 |
|---|---|---|
| Dify DSL 移除未定義 context 參照 | ✅ | YAML 語法驗證通過，可匯入 |
| n8n 純版：資料持久化（staticData） | ✅ | 主流程存單號/客戶 userId/明細，審核時查回 |
| n8n 純版：PDF 帶入真實明細 | ✅ | 移除 placeholder，帶入品項/數量/含稅単價/總價 |
| n8n 純版：回傳最初詢價客戶 | ✅ | 以 staticData 中 customerUserId 推播 |
| n8n 整合版（推薦） | ✅ | LINE→Web 系統 API，單一資料來源 |
| 整合版 Web API 實測 | ✅ | curl 實測 quote.submit 成功，回傳單號與完整計價 |

> 備註：路線 A 的 LINE/Dify/n8n 上線驗收，需由您填入自有帳號金鑰後依《LINE 串接與金鑰設定手冊》執行；本交付提供完整可匯入檔案與步驟。無法代為註冊第三方帳號（LINE、Dify、n8n、PDF 服務）的部分已明確標示；整合版所依賴的 Web API 已實測可用。
