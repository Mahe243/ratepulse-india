# RatePulse India — Security & Privacy Architecture

## 1. Core Security Principles
1. **Zero Credential Exposure:** Database URLs (`DATABASE_URL`) and administrative secrets (`ADMIN_API_TOKEN`) live exclusively in Cloudflare Worker Secrets (`wrangler secret put`) and local `.dev.vars` (gitignored). Never prefixed with `VITE_`.
2. **No Browser-to-DB Access:** All database reads and writes pass through validated Hono API endpoints on the Cloudflare Worker.
3. **Strict Input & Output Validation:** Every API request body, query parameter, and path parameter is validated with **Zod**. Unknown fields are stripped.

---

## 2. Privacy & Data Minimization (Consumer Contribution System)
When users submit an anonymous rate change report:
- **Collected:** Institution, product category, benchmark (optional), previous rate, revised rate, effective date, optional public source URL, optional non-PII note.
- **Explicitly Prohibited (Never Requested or Stored):**
  - Account numbers, Loan Account Numbers (LAN)
  - PAN, Aadhaar, Passport, or any government ID
  - OTPs, passwords, PINs, or bank statements
  - Email addresses, phone numbers, or names
- **Log Redaction:** Server logs and `audit_logs` never record raw IP addresses or request bodies of rejected PII-like inputs. IP addresses used for rate-limiting are hashed in-memory or via a daily-rotating salt (`SHA-256(ip + daily_salt)`) before any storage or comparison.

---

## 3. HTTP Security Headers & CORS
Applied via Hono middleware on all `/api/*` responses:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Content-Security-Policy`: Restricts scripts/styles to `'self'` (with Vite dev allowance in local dev only).
- **CORS:** Same-origin by default; no wildcard `*` on state-changing endpoints.

---

## 4. Abuse Prevention & Rate Limiting
Public endpoints (`POST /api/v1/reports`) are protected by:
1. **Zod Schema Constraints:** Reasonable numeric bounds (e.g., rates between `0.01%` and `45.00%`), valid date ranges, max string lengths, and URL protocol validation (`https:` only).
2. **PII Pattern Guard:** Server-side regex check rejects submissions containing 10-character PAN-like patterns, 12-digit Aadhaar-like sequences, or 11+ digit account numbers with a clear user-friendly error message.
3. **Deduplication:** Identical `(institution_id, product_category, previous_rate, revised_rate, effective_date)` submissions within a 24-hour window are flagged/throttled rather than creating duplicate noise.
4. **Rate Limiting:** Per-client hashed-IP sliding window check using database/in-isolate tracking (e.g., max 5 reports per hour per client hash).

---

## 5. Administrative Moderation Workflow
- **No Homemade Insecure Auth:** We do not implement custom username/password login or weak JWTs for v1.
- **Protected Admin Endpoints (`/api/v1/admin/*`):**
  - Protected by a high-entropy `ADMIN_API_TOKEN` stored in Cloudflare Worker Secrets.
  - Verified using constant-time string comparison (`crypto.subtle.timingSafeEqual` over UTF-8 digests) via `Authorization: Bearer <token>`.
  - If `ADMIN_API_TOKEN` is unset in an environment, all `/api/v1/admin/*` routes fail closed with `503 Service Unavailable`.
- Every admin action (verify, promote, reject) writes an immutable record to `audit_logs`.
