# LINE 串接與金鑰設定手冊（n8n + Dify）

本手冊說明如何把「袋子王 AI 報價系統」的 n8n + Dify 流程接上您自己的 LINE 官方帳號。所有需要您本人申請的帳號與金鑰，皆在「您需要準備的項目」清楚列出；填入後即可上線。

---

## 一、整體串接架構

```
客戶 LINE 訊息
   │ (1) Webhook POST
   ▼
n8n「詢價主流程」 ──(2) 呼叫──▶ Dify 工作流（AI 解析 + 計價）
   │                                  │
   │ (3) 回覆客戶「已收到」             ▼ 回傳 parsed + quote
   │ (4) 推播管理員（含 Approve/Reject 按鈕）
   ▼
管理員於 LINE 點選按鈕
   │ (5) Postback POST
   ▼
n8n「審核回呼流程」──(6) Approve→組 HTML→轉 PDF──▶ (7) 回傳客戶 PDF 連結
                     └─ Reject→通知客戶婉拒
```

對應檔案：
- `n8n/bagking_inquiry_main.json` —— 純 n8n 版步驟 (1)~(4)（以 staticData 暫存）
- `n8n/bagking_approval_callback.json` —— 純 n8n 版步驟 (5)~(7)（依單號查回真實明細、回傳最初客戶）
- `n8n/bagking_inquiry_via_webapi.json` —— **整合版（推薦）**：LINE 直接呼叫已上線 Web 系統 API，以資料庫為單一真實來源
- `dify/bagking_inquiry_parser.dify.yml` —— Dify 解析＋計價工作流

### 兩種 n8n 版本怎麼選？

| 版本 | 資料來源 | 優點 | 適用 |
|---|---|---|---|
| 純 n8n（main + callback） | n8n staticData 暫存 | 完全獨立、不依賴 Web 系統 | 想純用 Dify+n8n+LINE |
| 整合版（via_webapi，推薦） | 已上線 Web 系統資料庫 | 單一真實來源、後台可同步看到、報價明細永久保存 | 同時使用路線 B Web 系統者 |

> 整合版把 LINE 當作通路、Web 系統當作 Business Engine 與資料庫，最符合三層解耦且最易維運。審核可直接在 Web 後台 `/admin/pending` 完成（按 Approve 後客戶以單號於 `/track` 下載 PDF）。

---

## 二、您需要準備的項目（需本人申請）

| 項目 | 取得位置 | 用途 |
|---|---|---|
| LINE 官方帳號 | [LINE Official Account Manager](https://manager.line.biz/) | 客戶互動入口 |
| Messaging API Channel | [LINE Developers Console](https://developers.line.biz/console/) | 取得 Channel access token |
| Channel access token（長期） | LINE Developers → 您的 Channel → Messaging API 頁籤 | n8n 呼叫 LINE API 用 |
| 管理員的 LINE userId | 加官方帳號為好友後，由 webhook 事件 `source.userId` 取得 | 推播審核通知對象 |
| Dify 帳號與 API 金鑰 | [Dify](https://dify.ai/) → 您的 App → API 存取 | n8n 呼叫 Dify 用 |
| n8n 環境 | [n8n Cloud](https://n8n.io/) 或自架 | 執行工作流 |
| HTML→PDF 服務（擇一） | PDFShift / Gotenberg（自架）/ n8n-nodes-puppeteer | 產生報價單 PDF |

---

## 三、n8n 環境變數設定

在 n8n 的「Settings → Variables」或 `.env` 中設定下列變數（兩個工作流共用）：

| 變數名稱 | 說明 | 範例 |
|---|---|---|
| `DIFY_API_URL` | Dify API 基底位址 | `https://api.dify.ai/v1` |
| `DIFY_API_KEY` | Dify 工作流 App 的 API Key | `app-xxxxxxxx` |
| `LINE_CHANNEL_ACCESS_TOKEN` | LINE Messaging API 長期 token | `xxxxxxxx` |
| `ADMIN_LINE_USER_ID` | 管理員/業務的 LINE userId | `Uxxxxxxxx` |
| `CUSTOMER_LINE_USER_ID` | （示範用）客戶 userId；正式應依單號動態帶入 | `Uxxxxxxxx` |
| `HTML2PDF_API_URL` | HTML→PDF 服務端點 | `https://api.pdfshift.io/v3/convert/pdf` |
| `HTML2PDF_API_KEY` | HTML→PDF 服務金鑰 | `sk_xxxxxxxx` |
| `WEBAPP_API_URL` | （整合版用）已上線 Web 系統網址 | `https://你的網域.manus.space` |

> 安全提醒：請勿把上述金鑰直接寫死在工作流節點或提交到版本庫，一律使用 n8n 變數或 Credentials 管理。

---

## 四、設定步驟

### 步驟 1：匯入 n8n 工作流
1. 登入 n8n → 右上「⋯」→「Import from File」。
2. 分別匯入 `bagking_inquiry_main.json` 與 `bagking_approval_callback.json`。
3. 兩個工作流的 Webhook 節點各會產生一個 **Production URL**，請記下：
   - 主流程：`https://<你的n8n網域>/webhook/bagking-line-webhook`
   - 審核回呼：`https://<你的n8n網域>/webhook/bagking-line-postback`

### 步驟 2：匯入 Dify 工作流
1. 登入 Dify → 左下「匯入 DSL 檔案」→ 選 `bagking_inquiry_parser.dify.yml`。
2. 設定 LLM 節點的模型供應商與金鑰（OpenAI 等）。
3. 發布工作流，於「API 存取」取得 API Key，填入 n8n 的 `DIFY_API_KEY`。

### 步驟 3：設定 LINE Webhook
1. 進入 LINE Developers Console → 您的 Messaging API Channel。
2. 將 **Webhook URL** 設為 n8n 主流程的 Production URL（步驟 1）。
3. 開啟「Use webhook」。
4. 關閉「自動回應訊息」、開啟「Webhook」回應模式（避免官方預設罐頭訊息干擾）。
5. postback 事件同樣會送到「Webhook URL」。本手冊將「主流程」與「審核回呼」拆成兩個 webhook 路徑；若您的 Channel 僅允許單一 Webhook URL，可改為：在主流程 webhook 內以 `events[].type` 判斷 `message` 或 `postback` 後分流（見下方「單一 Webhook 合併方案」）。

### 步驟 4：取得管理員 userId
1. 用管理員的 LINE 帳號加官方帳號為好友並隨意傳一則訊息。
2. 在 n8n 主流程 webhook 節點查看執行紀錄，複製 `source.userId`。
3. 填入 `ADMIN_LINE_USER_ID`。

### 步驟 5：設定 HTML→PDF
- **方案 A（最簡）**：註冊 PDFShift，取得 API key，填入 `HTML2PDF_API_URL` 與 `HTML2PDF_API_KEY`。
- **方案 B（自架免費）**：以 Docker 跑 Gotenberg，`HTML2PDF_API_URL` 指向 `http://<gotenberg>:3000/forms/chromium/convert/html`。
- **方案 C（n8n 內建）**：安裝社群節點 `n8n-nodes-puppeteer`，以瀏覽器直接渲染 PDF，省去外部服務。

### 步驟 6：上線測試
1. 用測試帳號對官方帳號輸入：「我要訂製環保袋 1000 個，要印 Logo」。
2. 應收到「已收到您的詢價」並產生單號。
3. 管理員 LINE 應收到含 Approve/Reject 按鈕的審核卡片。
4. 點 Approve → 客戶收到報價單 PDF 連結；點 Reject → 客戶收到婉拒訊息。

---

## 五、單一 Webhook 合併方案（選用）

若您只想用一個 Webhook URL，可在主流程的「解析 LINE 訊息」Code 節點後加一個 IF 節點：
- `events[].type == 'message'` → 走詢價解析分支
- `events[].type == 'postback'` → 走審核回呼分支（把 `bagking_approval_callback.json` 的節點複製進來）

這樣 LINE Console 只需設定一個 Webhook URL，維運更單純。

---

## 六、常見問題

| 問題 | 排查方向 |
|---|---|
| LINE 沒有任何回應 | 確認「自動回應」已關、「Webhook」已開；檢查 n8n webhook 是否為 Production URL（非 Test URL） |
| 管理員收不到審核卡片 | 確認 `ADMIN_LINE_USER_ID` 正確、管理員已加好友 |
| Dify 回傳錯誤 | 確認 `DIFY_API_KEY` 正確、工作流已發布、`response_mode` 為 `blocking` |
| PDF 產不出來 | 確認 HTML→PDF 服務金鑰與端點；先用 Postman 單獨測試該服務 |
| 計價金額不對 | 對照 Dify Code 節點 `COST_TABLE` 與 `historical_cost_data.csv` 是否同步 |
