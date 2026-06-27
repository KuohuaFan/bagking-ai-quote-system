# BagKing AI Quote System

[![CI](https://github.com/KuohuaFan/bagking-ai-quote-system/actions/workflows/ci.yml/badge.svg)](https://github.com/KuohuaFan/bagking-ai-quote-system/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

> 繁體中文版請見 [README.md](./README.md)

An open-source, **fully on-premise-capable** AI quotation system for the bag/tote manufacturing business. Customers describe their needs in natural language; the system parses the request, prices it using a "38% gross margin + 5% sales tax + quantity-tier discount" formula, and—after an admin review—produces a formal quotation.

It uses a **three-layer decoupled architecture** with a **pluggable AI parsing layer**, so it is never locked to any single LLM. You can freely switch between a local open-source model (Ollama), a cloud API (OpenAI-compatible), or a pure rule-based parser.

License: MIT.

---

## Features

The system implements the full inquiry-to-quote flow. A customer types a request in natural language (e.g. "I want to order 1000 eco bags with a printed logo"). The AI parsing layer structures it into item, material, quantity, and special specs; the system fuzzy-matches it against a historical cost table, and the pricing engine computes pre-tax and post-tax quotes with quantity-tier discounts. Every inquiry lands in an admin review queue; once approved, the customer can look it up by quote number and print/download the formal quotation. The admin panel also provides cost-table maintenance (CRUD) and a full inquiry history.

| Feature | Description |
|---|---|
| Natural-language inquiry | Free-text input with example prompts |
| AI intent parsing | Structured output: item / material / quantity / specs / printing / customer |
| Cost database | Built-in bag cost table with item + material fuzzy matching |
| Pricing engine | Pre-tax = base cost / 0.62 (38% margin); post-tax = pre-tax × 1.05; quantity-tier discounts |
| Admin review | Pending queue, approve / reject, review notes |
| Quotation document | Brand header, line items, tax-inclusive total; print / save as PDF |
| Quote lookup | Customers query status and download approved quotes by number |
| Inquiry history | Admin browses all records with status and timestamps |

---

## Architecture: Three Decoupled Layers

```
┌─────────────────────────────────────────────────────────────┐
│  Frontend (React + Vite + Tailwind)                          │
│  Customer inquiry / lookup / admin panel / quote printing    │
└───────────────┬─────────────────────────────────────────────┘
                │ tRPC over HTTP
┌───────────────▼─────────────────────────────────────────────┐
│  Workflow / API layer (Express + tRPC)                       │
│  Submit inquiry, review, lookup, cost-table maintenance      │
└───────┬───────────────────────────┬─────────────────────────┘
        │                           │
┌───────▼─────────┐       ┌─────────▼──────────────────────────┐
│  AI parsing      │       │  Business Engine (pricing)         │
│  (pluggable LLM) │       │  38% margin / 5% tax / tier disc.  │
│  ollama/openai/  │       │  Decoupled, pure functions, tested │
│  manus/rule      │       └─────────┬──────────────────────────┘
└──────────────────┘                 │
                          ┌──────────▼──────────┐
                          │  MySQL (costs/quotes)│
                          └─────────────────────┘
```

The AI parsing layer (`server/aiParser.ts` + `server/llmProvider.ts`) and the pricing layer (`server/businessEngine.ts`) are independent modules that can be tested, replaced, or extracted into standalone services.

---

## Pluggable LLM: never locked to one model

Switch the parsing source via the `LLM_PROVIDER` environment variable:

| `LLM_PROVIDER` | Source | On-prem level | Notes |
|---|---|---|---|
| `ollama` (default) | Local open-source models (Llama 3 / Qwen / Mistral…) | **Fully local** | No data leaves your network; needs a machine that can run the model |
| `openai` | OpenAI-compatible API | Hybrid | App runs locally, model in the cloud; lightest footprint |
| `manus` | Manus platform built-in LLM | Hosted | Only available inside the Manus environment |
| `rule` | Pure rule-based (keyword/regex) | Fully local, zero model | No LLM needed; lower accuracy; offline fallback |

In addition, `LLM_RULE_FALLBACK=true` (default) automatically falls back to the rule-based parser if the primary provider fails, **so the system never goes down because the LLM is unavailable**.

---

## Quick Start (on-prem, one-command Docker)

Requirements: Docker and Docker Compose.

```bash
# 1. Get the code
git clone https://github.com/KuohuaFan/bagking-ai-quote-system.git
cd bagking-ai-quote-system

# 2. Prepare environment variables
cp env.example.txt .env
#   Edit .env as needed (at least change JWT_SECRET; defaults to local Ollama)

# 3. Start (app + mysql + ollama)
docker compose up -d --build

# 4. On first run, pull an Ollama model (size varies by model)
docker compose exec ollama ollama pull qwen2.5:7b-instruct

# 5. Open the browser
#   http://localhost:3000
```

Tables and 20 seed cost rows are created automatically on app startup by `scripts/init-db.mjs` (idempotent—restarts won't reseed).

### Prefer a cloud API instead of a local model?

Set `.env` to:

```bash
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-xxxx
OPENAI_MODEL=gpt-4o-mini
```

Then `docker compose up -d`—no code changes required.

---

## Local Development (without Docker)

```bash
corepack enable
pnpm install

# Provide a MySQL and set DATABASE_URL in .env
cp env.example.txt .env

# Apply tables and seed data
node scripts/init-db.mjs

# Start the dev server
pnpm dev
```

| Command | Description |
|---|---|
| `pnpm dev` | Dev mode (hot reload) |
| `pnpm build` | Build frontend + backend |
| `pnpm start` | Run the production build |
| `pnpm test` | Run vitest tests |
| `pnpm check` | TypeScript type check |

---

## Pricing Formula

```
base cost      = costTable.baseCost + (printing ? costTable.printingCost : 0)
pre-tax price  = base cost / 0.62              # ensures 38% gross margin
discounted     = pre-tax price × discountFactor # by quantity tier
tax-incl. unit = discounted × 1.05             # 5% sales tax
tax-incl. total= discounted × quantity × 1.05
```

Quantity-tier discounts (adjustable in `server/businessEngine.ts`): 500–999 → 3%, 1000–2999 → 5%, 3000–4999 → 6.5%, 5000+ → 8%.

---

## Project Structure

```
client/            Frontend (React + Tailwind + shadcn/ui)
  src/pages/        Inquiry home, result, lookup, admin panel
server/
  aiParser.ts       AI parsing layer (calls pluggable provider)
  llmProvider.ts    Pluggable LLM providers (ollama/openai/manus/rule)
  ruleParser.ts     Rule-based, zero-LLM parser
  businessEngine.ts Pricing engine (pure functions, easy to test)
  db.ts             Database query helpers
  routers.ts        tRPC API (inquiry/review/lookup/cost-table)
drizzle/schema.ts   Table definitions
scripts/init-db.mjs On-prem DB init + seed
docker-compose.yml  One-command on-prem deploy (app + mysql + ollama)
delivery/           Dify / n8n / LINE channel deliverables (DSL, workflows, guides)
```

---

## Authentication Note (on-prem)

When this project ran on the Manus platform, user/admin login used Manus OAuth. **For a fully on-premise deployment, replace it with your own authentication** (username/password, corporate SSO, Keycloak, etc.); the relevant entry points live under `server/_core/`. The AI parsing and pricing cores are fully local and decoupled from authentication.

> For an intranet/single-machine trial, you may temporarily relax the admin-permission check and wire up proper auth before going live.

---

## Optional: LINE / Dify / n8n Channel

To use a LINE Official Account as the customer entry point and orchestrate the flow with Dify + n8n, the `delivery/` directory ships importable workflows and setup guides (Dify DSL, n8n workflow JSON, System Prompt, RAG guide, LINE integration guide). The integrated workflow can call this system's API directly, keeping the database as the single source of truth.

---

## License

MIT License. See [LICENSE](./LICENSE).
