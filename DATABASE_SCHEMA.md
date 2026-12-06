# RatePulse India — Database Schema & ER Design

## 1. Design Principles
- **Numeric Precision:** All interest rates (`numeric(6, 3)`, e.g., `6.500%` or `8.750%`), basis-point deltas (`integer`), and monetary amounts (`numeric(14, 2)`) use exact decimal/integer types—never IEEE 754 `real`/`double precision`.
- **Append-Only History:** Existing records in `rbi_policy_events` and `rate_history` are never overwritten on revision. `lending_rates` and `deposit_rates` represent current effective snapshots linked to `rate_history` and `announcements`.
- **Provenance Separation:** Every rate and announcement explicitly tracks `verification_status` (`officially_verified`, `reported_by_media`, `borrower_reported`, `awaiting_verification`, `rejected`) and links to `announcement_sources`.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    institutions ||--o{ institution_aliases : "has"
    institutions ||--o{ rate_products : "offers"
    institutions ||--o{ lending_benchmarks : "publishes"
    institutions ||--o{ lending_rates : "sets"
    institutions ||--o{ deposit_rates : "sets"
    institutions ||--o{ announcements : "subject_of"
    institutions ||--o{ borrower_reports : "reported_for"

    lending_benchmarks ||--o{ lending_rates : "referenced_by"
    rate_products ||--o{ lending_rates : "categorizes"
    rate_products ||--o{ deposit_rates : "categorizes"
    rate_products ||--o{ rate_history : "tracks"

    announcements ||--o{ announcement_sources : "evidenced_by"
    announcements ||--o{ rate_history : "triggers"
    announcement_sources ||--o{ source_checks : "monitored_in"

    institutions {
        uuid id PK
        text slug UK
        text name
        text short_name
        text category
        text official_website
        text rates_page_url
        boolean is_active
    }

    rbi_policy_events {
        uuid id PK
        numeric repo_rate
        numeric sdf_rate
        numeric msf_rate
        numeric bank_rate
        text mpc_stance
        integer repo_delta_bps
        date announcement_date
        date effective_date
        text title
        text summary
        text source_url
        text verification_status
    }

    lending_benchmarks {
        uuid id PK
        uuid institution_id FK
        text benchmark_type
        text benchmark_name
        numeric current_rate
        date effective_date
        text reset_frequency
        text verification_status
        text source_url
    }

    lending_rates {
        uuid id PK
        uuid institution_id FK
        uuid product_id FK
        uuid benchmark_id FK
        text loan_category
        numeric benchmark_rate
        numeric spread_min
        numeric spread_max
        numeric effective_rate_min
        numeric effective_rate_max
        date announcement_date
        date effective_date
        text verification_status
        text source_url
    }

    deposit_rates {
        uuid id PK
        uuid institution_id FK
        uuid product_id FK
        text deposit_category
        text tenure_label
        integer tenure_min_days
        integer tenure_max_days
        numeric general_rate
        numeric senior_rate
        boolean is_callable
        text payout_type
        numeric min_deposit_inr
        date announcement_date
        date effective_date
        text verification_status
        text source_url
    }

    announcements {
        uuid id PK
        uuid institution_id FK
        text slug UK
        text title
        text category
        text product_category
        numeric previous_rate
        numeric revised_rate
        integer delta_bps
        date announcement_date
        date publication_date
        date effective_date
        text customer_category
        text verification_status
        text summary
        text customer_implication
        text canonical_url
        text content_hash UK
    }

    borrower_reports {
        uuid id PK
        uuid institution_id FK
        text report_type
        text product_category
        text benchmark_type
        numeric previous_rate
        numeric revised_rate
        date effective_date
        text supporting_url
        text notes
        text client_hash
        text status
    }
```

---

## 3. Tables & Indexing Strategy

1. **`institutions`**: Canonical list of RBI and monitored Indian banks (public, private, SFB). Indexed on `slug` (unique) and `is_active`.
2. **`institution_aliases`**: Maps variations (`"State Bank of India"`, `"SBI"`, `"S.B.I."`) to `institution_id` for deterministic RSS/news entity resolution. Unique index on `lower(alias)`.
3. **`rbi_policy_events`**: Chronological Monetary Policy Committee decisions and rate changes. Indexed on `announcement_date DESC` and `effective_date DESC`.
4. **`rate_products`**: Normalized product definitions per institution (e.g., Home Loan Floating, Car Loan, General FD, Savings Account).
5. **`lending_benchmarks`**: Tracks EBLR, RLLR, 1Y MCLR, 6M MCLR, Base Rate per institution separately from retail spreads.
6. **`lending_rates`**: Current published lending rate ranges (`benchmark_rate` + `spread_min..max` = `effective_rate_min..max`).
7. **`deposit_rates`**: Current FD, Senior FD, and Savings slab rates with `tenure_min_days`, `tenure_max_days`, `is_callable`, `payout_type`, `min_deposit_inr`.
8. **`announcements`**: Ingested or curated rate change events with `content_hash` (unique) and `canonical_url` for idempotent deduplication, plus `verification_status`.
9. **`announcement_sources`**: Links an announcement to one or more source URLs (official circular, RBI press release, financial news RSS).
10. **`source_checks`**: Observability log of every scheduled or manual source poll (`source_name`, `source_url`, `status`, `items_found`, `items_ingested`, `error_message`, `checked_at`). Powers the *"as of [last checked timestamp]"* trust indicator.
11. **`rate_history`**: Append-only ledger of every verified rate transition (`previous_rate`, `revised_rate`, `delta_bps`, `effective_date`, `announcement_id`).
12. **`borrower_reports`**: Anonymous consumer-submitted rate changes, isolated from verified tables, rate-limited by `client_hash`, and moderated via `status`.
13. **`audit_logs`**: Immutable trail of administrative verification/rejection actions and automated pipeline state changes.
