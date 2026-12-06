# RatePulse India — Prioritised Product Backlog

## Priority Definitions
- **P0 (MVP Launch):** Essential for the first public release. Validates the core RBI → Bank → Personal Impact proposition with high trust.
- **P1 (Post-Validation):** Important enhancements after initial user validation and traffic feedback.
- **P2 (Future Expansion):** Longer-term platform capabilities as coverage and traffic scale.

---

## P0 — Essential for First Public Release

### Module A: RBI & Bank Rate Tracker
- **P0-A1:** RBI Policy Timeline tracking Repo, SDF, MSF, Bank Rate, MPC stance, announcement date, effective date, and official RBI source URL.
- **P0-A2:** Institution registry with aliases (e.g., "SBI" / "State Bank of India") for reliable matching.
- **P0-A3:** Bank Lending Rate Tracker covering Home, Car, and Personal loans with explicit benchmark separation (EBLR, RLLR, MCLR, Base Rate).
- **P0-A4:** Deposit Rate Tracker covering Fixed Deposits (general & senior citizen, tenure ranges, callable/non-callable, cumulative/non-cumulative) and Savings Account slabs.
- **P0-A5:** Explicit "No verified rate revision found in the sources monitored as of [timestamp]" state when no update is detected.

### Module B: Personal Financial Impact
- **P0-B1:** Loan Impact Calculator (reducing-balance EMI, zero-interest edge case, +10/+25/+50/+75/+100 bps scenarios, EMI hike vs. tenure extension comparison, reset frequency & spread caveats).
- **P0-B2:** FD Maturity Calculator (principal, tenure, compounding frequency, cumulative vs. payout, general vs. senior citizen, effective annual yield).
- **P0-B3:** Savings Account Interest Estimator (balance slab calculation, daily-balance rule explanation).
- **P0-B4:** Indian currency formatting (`₹1,00,000`) across all inputs and outputs.

### Module C: Automated Announcement Monitoring
- **P0-C1:** Modular ingestion pipeline with RBI RSS/press-release adapter and public financial news RSS adapters.
- **P0-C2:** Deterministic extraction (institution matching, rate parsing, bps delta, date normalization) without paid LLM APIs.
- **P0-C3:** 5-state Verification Model (`officially_verified`, `reported_by_media`, `borrower_reported`, `awaiting_verification`, `rejected`).
- **P0-C4:** Deduplication via canonical URL and content SHA-256 hashing; historical rate preservation (append-only `rate_history`).
- **P0-C5:** Cloudflare Worker Cron Trigger for scheduled checks + `source_checks` observability log.

### Module D: Consumer Contribution & Trust
- **P0-D1:** Anonymous borrower/depositor rate revision report form (no PII: no PAN, Aadhaar, account numbers, OTPs).
- **P0-D2:** Rate limiting, Zod validation, and duplicate detection on public submissions.
- **P0-D3:** Protected administrative verification workflow (API token-gated moderation endpoints + CLI/admin script) to promote or reject `awaiting_verification` items.
- **P0-D4:** Dedicated Announcement Detail page and Methodology & About page.

---

## P1 — Important After Initial Validation
- **P1-1:** Expand lending categories to Education Loans, Loan Against Property (LAP), and Business/MSME loans.
- **P1-2:** Expand deposit products to Recurring Deposits (RD) and Special-Tenure FD comparison highlights.
- **P1-3:** Bank-specific PDF circular parser (for banks publishing MCLR/FD revisions as PDFs).
- **P1-4:** Email/RSS/Web-Push alerts for users following a specific bank or benchmark (using zero-cost Cloudflare Workers + opt-in browser notifications or RSS feeds per bank).
- **P1-5:** Transmission lag analytics: historical chart showing days elapsed between an RBI repo change and each major bank's EBLR/FD response.
- **P1-6:** Pre-fill calculator defaults directly from a selected bank's latest verified benchmark or FD rate.

---

## P2 — Future Expansion
- **P2-1:** Broader coverage of Small Finance Banks (SFBs), cooperative banks, and major HFCs/NBFCs.
- **P2-2:** Tax-adjusted FD yield calculator (slab-based post-tax return vs. debt funds/small savings schemes).
- **P2-3:** Prepayment & balance-transfer breakeven analyzer (incorporating processing fees and stamp duty).
- **P2-4:** Multi-language support (Hindi, Tamil, Telugu, Marathi, Bengali).
- **P2-5:** Public read-only JSON/RSS API for personal finance researchers and journalists.
