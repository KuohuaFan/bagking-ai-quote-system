# ---------- 階段 1：建置 ----------
FROM node:22-slim AS builder
WORKDIR /app

# 啟用 pnpm
RUN corepack enable

# 先複製相依定義，利用快取
COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile

# 複製原始碼並建置（前端 vite build + 後端 esbuild bundle）
COPY . .
RUN pnpm build

# ---------- 階段 2：執行 ----------
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN corepack enable

# 僅安裝 production 相依
COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN pnpm install --frozen-lockfile --prod

# 複製建置產物與啟動所需檔案
COPY --from=builder /app/dist ./dist
COPY drizzle ./drizzle
COPY drizzle.config.ts ./
COPY scripts ./scripts

EXPOSE 3000

# 啟動前先套用資料庫 migration 與種子（idempotent），再啟動伺服器
CMD ["sh", "-c", "node scripts/init-db.mjs && node dist/index.js"]
