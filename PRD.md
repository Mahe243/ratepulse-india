# RatePulse India — Product Requirements Document (PRD)

## 1. Executive Summary
**RatePulse India** is an Indian interest rate monitoring and personal financial impact platform. It bridges the information gap between:
1. **Reserve Bank of India (RBI)** monetary policy decisions (Repo Rate, SDF, MSF, Bank Rate, MPC stance).
2. **Actual bank and financial institution rate revisions** (lending benchmarks like EBLR/RLLR/MCLR, and deposit products like Fixed Deposits and Savings Accounts).
3. **Personal financial impact** on individual Indian borrowers and depositors.

**Core Proposition:**  
*Understand what RBI changes, track how banks respond, and discover how those changes affect your money.*

---

## 2. Problem Statement & Market Gap
When the RBI Monetary Policy Committee (MPC) revises the policy repo rate, transmission to consumers is neither instantaneous nor uniform:
- **External Benchmark Linked Loans (EBLR/RLLR):** Under RBI guidelines, floating-rate retail loans (home, auto, personal) linked to external benchmarks must reset at least once every three months, though banks vary on their exact reset dates (e.g., 1st of the following month vs. quarterly anniversary of sanction).
- **Legacy MCLR / Base Rate Loans:** Transmission lags significantly behind repo movements and depends on banks' marginal cost of funds.
- **Spreads & Credit Risk Premiums:** A bank's published benchmark movement does not automatically equal a borrower's effective rate change if contractual spreads or credit profiles differ.
- **Fixed & Savings Deposits:** Banks adjust FD tenures selectively (e.g., special 400-day or 444-day tenures) and changes apply only to *new* deposits or *renewals*, not existing locked-in FDs.

Consumers currently piece this together from fragmented bank circulars, sensationalised news headlines, and generic EMI calculators that assume 1:1 immediate pass-through.

---

## 3. Jobs to be Done (JTBD)

### Primary JTBD (Rate Transmission)
> *"When RBI changes interest rates, help me understand what has changed at my bank and what it means for my personal finances without making me search across multiple websites."*

### Secondary JTBD (Planning & Comparison)
> *"When I am planning a loan or deposit, help me compare current rates and understand the financial consequences of my choices."*

---

## 4. Target Personas (Initial Launch)
1. **Existing Floating-Rate Home Loan Borrower:** Wants to know if their bank revised its EBLR/RLLR/MCLR, when their next reset date is, and whether to absorb an EMI hike or extend tenure.
2. **Prospective Borrower:** Comparing home/car/personal loan benchmarks and spreads across major public and private banks.
3. **Retail Depositor / Senior Citizen:** Tracking FD and savings slab revisions across banks, comparing general vs. senior citizen yields, and calculating post-compounding maturity.

---

## 5. MVP Philosophy & Scope Boundaries
- **Accuracy over feature count:** Every displayed rate must carry a source URL, announcement date, effective date, and verification status.
- **No fabricated data:** Never invent current bank rates or hardcode today's RBI rate as permanent truth. When no revision is detected, explicitly state: *"No verified rate revision found in the sources monitored as of [last checked timestamp]."*
- **Zero-cost infrastructure:** Built to run within free tiers of Cloudflare Workers + Static Assets, Neon PostgreSQL, and GitHub.
- **Initial Bank Coverage (Manageable Cohort):** Start with a focused set of major Indian public and private sector banks (e.g., SBI, HDFC Bank, ICICI Bank, Axis Bank, Kotak Mahindra Bank, Bank of Baroda, Punjab National Bank, Canara Bank) rather than claiming exhaustive coverage of all scheduled commercial banks and NBFCs.

---

## 6. Success Metrics & North Star

### North Star Metric
**Number of users who successfully obtain a sourced, relevant answer about their bank's interest rate changes or personal financial impact.**

### Supporting Validation Metrics
- Unique visitors (mobile vs. desktop split).
- Loan Impact Calculator completion rate (scenarios run).
- Deposit / FD Calculator completion rate.
- Percentage of visitors checking a specific lender page/filter.
- Repeat visits within 7 days of an RBI MPC or major bank rate announcement.
- Number of valid, non-spam borrower-submitted rate reports.
- Source click-through rate (percentage of users verifying the original circular/source link).

---

## 7. Non-Goals for v1 (Explicit Exclusions)
- Account aggregation (AA) or fetching user bank statements.
- User authentication / persistent personal portfolios (progressive commitment: calculators work with zero sign-up).
- Credit score checks, loan origination, or affiliate lead-generation forms.
- Automated scraping behind logins, CAPTCHAs, or paywalls.
- Paid LLM-based news summarization.
