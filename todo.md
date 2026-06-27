# XXX AI 報價系統 TODO

## 資料庫與後端
- [x] 資料庫 schema：成本資料表 (cost_items)、詢價/報價單表 (quotes)
- [x] 種子資料：匯入 20 筆包袋成本資料
- [x] 成本資料庫模糊比對查詢 helper
- [x] Business Engine 計價模組（38% 毛利、5% 稅、級距折扣）
- [x] AI 意圖解析模組（LLM 結構化 JSON 輸出，整合於 quote.submit）
- [x] 建立詢價 procedure（解析→查表→計價→存檔，產生單號）
- [x] 管理員審核 procedure（list / approve / reject）
- [x] 單號查詢 procedure（公開）
- [x] 詢價記錄列表 procedure（管理員）
- [x] 新詢價建立時發送 owner 通知（待審核提醒）
- [x] 成本資料表管理 procedure（管理員 CRUD，選做）

## 前端
- [x] 設計風格與全域主題（專業感、品牌色：深靛藍＋琥珀金）
- [x] 首頁：客戶口語詢價介面
- [x] 詢價結果頁：顯示解析與報價摘要、單號
- [x] 單號查詢頁：查狀態、下載 PDF
- [x] 管理員後台：待審核列表 + Approve/Reject
- [x] 管理員後台：所有詢價記錄（狀態、時間戳）
- [x] 管理員後台：成本資料表瀏覽 + CRUD
- [x] PDF 報價單生成（品牌 Logo 佔位、品項明細、含稅總價，HTML 列印方案）

## 測試與部署
- [x] vitest：計價引擎測試（10 項通過）
- [x] 端到端實測：AI 解析→計價→存檔→單號查詢
- [x] 部署驗收核心流程

## 路線 A 交付物（原廠規格）
- [x] Dify Workflow DSL（可匯入 YAML，含解析＋計價 Code 節點）
- [x] n8n Workflow JSON（詢價主流程 + 審核回呼兩支）
- [x] System Prompt（嚴格 JSON + JSON Schema）
- [x] RAG 知識庫設定指南（兩種策略）
- [x] LINE 串接與金鑰設定手冊
- [x] 交接文件（README）與驗收對照表
- [x] 打包交付物為 zip 並驗證格式

## 開源化與地端部署
- [x] 重構 AI 解析層為可插拔多供應商（manus / openai / ollama / rule）
- [x] 新增 llmProvider 抽象與環境變數 LLM_PROVIDER（預設 ollama）
- [x] 規則式（rule）零 LLM 備援解析
- [x] env 範例檔（env.example.txt，含各供應商設定範例）
- [x] docker-compose（app + mysql + ollama）地端一鍵啟動
- [x] Dockerfile（多階段建置 Node）
- [x] MIT LICENSE
- [x] 開源 README（地端部署步驟、LLM 切換說明、架構圖）＋英文版 README
- [x] 驗證 rule 與 ollama 模式可運作（rule fallback 實測通過）
- [x] 建立 GitHub public repo 並推送（KuohuaFan/bagking-ai-quote-system）
- [x] GitHub Actions CI（型別檢查→測試→建置，已綠燈）

## 介面調整（依使用者回饋）
- [x] 品牌名稱由「XXX」改為 XXX（brand.ts 統一套用）
- [x] 查詢報價進度頁新增「回首頁／上一頁／下一頁」導覽按鈕
