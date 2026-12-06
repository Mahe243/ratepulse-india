# RatePulse India — System Architecture

## 1. Architectural Overview
RatePulse India is designed as a single-deployment, edge-first full-stack web application hosted on **Cloudflare Workers** with **Cloudflare Workers Static Assets**, backed by **Neon Serverless PostgreSQL** and **Drizzle ORM**.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Cloudflare Edge Network                         │
│                                                                         │
│  ┌───────────────────────────────┐   ┌───────────────────────────────┐  │
│  │  Workers Static Assets (SPA)  │   │  Cloudflare Worker (Hono API) │  │
│  │  React 19 + TypeScript + Vite │──▶│  /api/v1/*                    │  │
│  │  Tailwind CSS v4              │   │  - Zod Validation             │  │
│  └───────────────────────────────┘   │  - Rate Limiting & Security   │  │
│                                      │  - Cache Headers / KV-free    │  │
│  ┌───────────────────────────────┐   └──────────────┬────────────────┘  │
│  │  Cloudflare Cron Triggers     │                  │                   │
│  │  Scheduled Ingestion Pipeline │──────────────────┘                   │
│  └───────────────────────────────┘                  │                   │
└─────────────────────────────────────────────────────┼───────────────────┘
                                                      │ HTTPS (Pooled)
                                                      ▼
                                        ┌───────────────────────────┐
                                        │  Neon PostgreSQL          │
                                        │  @neondatabase/serverless │
                                        │  Drizzle ORM              │
                                        └───────────────────────────┘
```

---

## 2. Key Architectural Decisions & Trade-offs

### Decision 1: Cloudflare Workers + Static Assets vs. Cloudflare Pages + Separate Worker
- **Choice:** Single Cloudflare Worker with `[assets]` (Workers Static Assets) and `not_found_handling = "single-page-application"`.
- **Rationale:**
  - Unified deployment (`wrangler deploy`) with zero CORS complexity between frontend and `/api/v1/*` routes.
  - Native support for `scheduled()` Cron Triggers in the exact same Worker codebase, sharing Drizzle schemas, Zod validators, and ingestion services directly.
  - Cloudflare's official recommendation for new full-stack apps is Workers with Static Assets rather than Pages.
- **Trade-off:** All API routes and SPA fallback share the same Worker script, so we must keep Worker bundle size lean (no heavy DOM parsers like `jsdom` or `playwright` inside the Worker). We use lightweight regex/XML/HTML-token parsing for RSS feeds inside the Worker.

### Decision 2: Hono for Worker API Routing
- **Choice:** `hono` v4 for API routing, middleware, security headers, and structured error handling.
- **Rationale:** Tiny footprint (~14 KB), first-class TypeScript support, native Cloudflare Workers bindings (`c.env`), and clean middleware composition.

### Decision 3: Neon Serverless PostgreSQL + Drizzle ORM
- **Choice:** `@neondatabase/serverless` (HTTP/WebSocket driver) + `drizzle-orm/neon-http`.
- **Rationale:**
  - Cloudflare Workers run in V8 isolates without persistent TCP sockets; `@neondatabase/serverless` over HTTP (`neon()`) avoids connection-pool exhaustion and cold-start TCP overhead within Worker CPU/free-tier limits.
  - Drizzle ORM provides type-safe SQL queries, exact `numeric` column definitions, and deterministic migrations via `drizzle-kit`.
- **Trade-off:** HTTP driver is stateless per query (no multi-statement interactive transactions over HTTP); for multi-step atomic writes (e.g., updating a rate and appending to `rate_history`), we use `db.batch([...])` or Neon WebSocket `Pool` only where transactional atomicity is strictly required.

### Decision 4: Deterministic Financial Math Engine (Shared Pure TypeScript)
- **Choice:** Pure, zero-dependency TypeScript modules in `src/domain/finance/` shared between frontend (instant interactive feedback) and backend (API validation/unit tests).
- **Rationale:** Instantaneous slider/scenario updates on mobile without round-trip latency, 100% deterministic unit testability in Vitest, and zero risk of UI-vs-server calculation drift.

### Decision 5: Zero-Cost Ingestion & Verification Separation
- **Choice:** Deterministic RSS/Atom/HTML-meta extraction in Cloudflare Cron Triggers + `source_checks` audit table + `announcements` verification state machine.
- **Rationale:** Free tier Cloudflare Cron allows scheduled execution without paid LLM APIs. Automated ingestion **never** auto-promotes media reports or borrower reports to `officially_verified`. Only official RBI/bank disclosures or admin-verified items reach `officially_verified`.

---

## 3. Directory Structure

```
rbi/
├── src/
│   ├── domain/                  # Pure business logic & financial math (shared)
│   │   ├── finance/             # EMI, tenure, FD, savings, bps, INR formatting
│   │   ├── validation/          # Zod schemas for API & forms
│   │   └── types/               # Domain types & status enums
│   ├── db/                      # Drizzle schema, client factory, migrations
│   │   ├── schema.ts
│   │   ├── index.ts
│   │   └── seed.ts              # Idempotent reference seed (institutions, benchmarks)
│   ├── server/                  # Cloudflare Worker (Hono app + Cron handler)
│   │   ├── index.ts             # Worker entrypoint (fetch + scheduled)
│   │   ├── app.ts               # Hono app & middleware
│   │   ├── routes/              # /api/v1/* route handlers
│   │   └── ingestion/           # RSS adapters, parser, deduplicator, pipeline
│   └── client/                  # React + Vite + Tailwind frontend
│       ├── main.tsx
│       ├── App.tsx
│       ├── components/          # Reusable accessible UI primitives
│       ├── pages/               # 8 required pages + report/methodology views
│       └── lib/                 # API client & formatters
├── drizzle/                     # Generated SQL migrations
├── tests/
│   ├── unit/                    # Financial math, parsers, deduplication
│   ├── integration/             # API & DB contract tests
│   └── e2e/                     # Playwright mobile & desktop journeys
├── wrangler.jsonc               # Cloudflare Workers + Assets + Cron config
├── drizzle.config.ts
├── vite.config.ts
├── vitest.config.ts
└── playwright.config.ts
```

---

## 4. Caching & Free-Tier Budget Strategy
- **Neon Free Tier:** 0.5 GB storage, 190 compute hours/month. We minimize wake-ups by setting `Cache-Control: public, max-age=300, stale-while-revalidate=600` on read-heavy endpoints (`/api/v1/overview`, `/api/v1/rbi`, `/api/v1/rates/*`).
- **Cloudflare Workers Free Tier:** 100,000 requests/day, 10 ms CPU time per invocation. Static assets are served by Cloudflare's asset layer without invoking the Worker script.
- **Cron Frequency:** Every 6 hours (`0 */6 * * *`) — 4 runs/day, well within free-tier limits, keeping `last_checked_at` fresh without hammering bank/RBI servers.
