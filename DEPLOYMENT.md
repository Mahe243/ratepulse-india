# RatePulse India — Deployment & Operations Guide

## 1. Zero-Cost Infrastructure Stack
- **Compute & Static Assets:** Cloudflare Workers Free Tier (100,000 requests/day, Cron Triggers included)
- **Database:** Neon PostgreSQL Free Tier (0.5 GB storage, 190 compute hours/month)
- **Source Control:** GitHub Free

---

## 2. Neon PostgreSQL Setup
1. Create a free project in the [Neon Console](https://console.neon.tech/) (select **AWS Asia Pacific (Singapore) `ap-southeast-1`** or **Mumbai** if available on your plan for lowest Indian latency).
2. Copy the **Pooled connection string** (`postgres://...?sslmode=require`).
3. For local development:
   - Copy `.env.example` to `.env` and set `DATABASE_URL` and `ADMIN_API_TOKEN`.
   - Copy `.dev.vars.example` to `.dev.vars` and set `DATABASE_URL` and `ADMIN_API_TOKEN`.
4. Apply Drizzle migrations and seed canonical institutions:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
   *(For local development testing only, you may pass `npx tsx src/db/seed.ts --with-dev-fixtures` to populate clearly labelled `Dev Fixture` sample rows. Never pass `--with-dev-fixtures` in production.)*

---

## 3. Cloudflare Workers Deployment
1. Authenticate Wrangler:
   ```bash
   npx wrangler login
   ```
2. Set production secrets (never commit these to git):
   ```bash
   npx wrangler secret put DATABASE_URL
   npx wrangler secret put ADMIN_API_TOKEN
   ```
3. Build the React frontend and deploy the Worker + Static Assets + Cron Trigger:
   ```bash
   npm run deploy
   ```
4. Trigger an initial ingestion run (using your `ADMIN_API_TOKEN`):
   ```bash
   curl -X POST https://<your-worker-subdomain>.workers.dev/api/v1/admin/ingest \
     -H "Authorization: Bearer <YOUR_ADMIN_API_TOKEN>"
   ```

---

## 4. Administrative Moderation Workflow
Because v1 avoids homemade login forms, moderation is performed via token-authenticated API calls:
- **Verify an ingested announcement:**
  `POST /api/v1/admin/announcements/:id/moderate` with `{ "action": "verify", "reason": "Confirmed via RBI press release" }`
- **Verify or reject a borrower report:**
  `POST /api/v1/admin/reports/:id/moderate` with `{ "action": "verify" | "reject", "reason": "..." }`

All moderation actions are recorded in the immutable `audit_logs` table.
