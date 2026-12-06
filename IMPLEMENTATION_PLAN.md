# RatePulse India — Implementation Plan

## Phase 0: Discovery & Planning (Complete)
- Inspect workspace (clean repository).
- Produce `PRD.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `DATA_DICTIONARY.md`, `UX_GUIDELINES.md`, `SECURITY_AND_PRIVACY.md`, `IMPLEMENTATION_PLAN.md`, `PRODUCT_BACKLOG.md`.

## Phase 1: Data Foundation
- Initialize `package.json`, TypeScript (`tsconfig.json`), Vite, Tailwind CSS v4, Wrangler (`wrangler.jsonc`), Drizzle (`drizzle.config.ts`).
- Implement `src/domain/types/` and `src/domain/validation/` (Zod v4 schemas).
- Implement `src/domain/finance/` deterministic calculators (EMI, tenure extension, FD maturity, savings interest, bps math, INR formatting) + unit tests.
- Implement `src/db/schema.ts` and `src/db/index.ts`, generate Drizzle SQL migrations, and create `src/db/seed.ts` (development/reference fixtures clearly labelled).
- Implement Hono API skeleton (`src/server/app.ts`, `src/server/index.ts`) with security headers, error handling, and `/api/v1/health`.

## Phase 2: Core User Experience
- Implement `/api/v1/overview`, `/api/v1/rbi`, `/api/v1/rates/lending`, `/api/v1/rates/deposits`, `/api/v1/announcements`, `/api/v1/announcements/:slug`, `/api/v1/institutions`.
- Build React SPA with React Router and mobile-first accessible UI:
  1. Homepage ("What changed, and how does it affect your money?")
  2. RBI Policy Timeline
  3. Bank Rate Tracker (with filters: bank, loan type, benchmark, date, verification status)
  4. Loan Impact Calculator (progressive disclosure, +10/+25/+50/+75/+100 bps, EMI vs. tenure comparison, reset caveats)
  5. Deposit Rate Tracker (FD general/senior, savings slabs, callable/payout distinctions)
  6. FD & Savings Calculator
  7. Announcement Details Page
  8. Methodology & About Page

## Phase 3: Automated Data Ingestion
- Implement lightweight, zero-cost RSS/Atom & HTML metadata parser (`src/server/ingestion/parser.ts`).
- Implement deterministic rate & institution extractor (`src/server/ingestion/extractor.ts`) and SHA-256 deduplicator (`src/server/ingestion/dedup.ts`).
- Implement source adapters (RBI Press Releases / Notifications RSS, Economic Times / Business Standard / Mint public RSS feeds) with timeout, retry, and `source_checks` logging.
- Wire Cloudflare Worker `scheduled()` Cron handler and protected manual trigger `/api/v1/admin/ingest`.

## Phase 4: Consumer Contributions & Moderation
- Implement `POST /api/v1/reports` and `GET /api/v1/reports` with Zod validation, PII rejection guard, daily-salted IP rate limiting, and duplicate detection.
- Implement protected admin endpoints (`/api/v1/admin/reports/:id/verify`, `/api/v1/admin/announcements/:id/status`) with constant-time Bearer token auth and `audit_logs`.
- Build the "Report a Rate Change" modal/drawer and community reports section (strictly separated from verified bank rates).

## Phase 5: Quality, Testing & Deployment Readiness
- Run `tsc --noEmit` (typecheck), Vitest unit & integration tests, Vite production build, and Playwright E2E tests (mobile + desktop viewports).
- Create `.env.example`, `.dev.vars.example`, and `DEPLOYMENT.md` with step-by-step Neon + Cloudflare Workers setup instructions.
