# RatePulse India — Data Dictionary

## Enumerations

### `verification_status`
| Value | Meaning |
|---|---|
| `officially_verified` | Confirmed by an official RBI or bank circular/disclosure. |
| `reported_by_media` | Reported by a reputable financial publication; official bank confirmation pending. |
| `borrower_reported` | Submitted anonymously by a borrower/depositor; not yet independently verified. |
| `awaiting_verification` | Newly ingested or submitted item queued for review. |
| `rejected` | Inaccurate, duplicate, or unsupported claim. |

### `institution_category`
`central_bank`, `public_sector_bank`, `private_sector_bank`, `small_finance_bank`, `hfc_nbfc`

### `loan_category`
`home_loan`, `car_loan`, `personal_loan`, `education_loan`, `lap`, `msme_business`

### `benchmark_type`
`EBLR`, `RLLR`, `TBILL`, `MCLR_1Y`, `MCLR_6M`, `MCLR_3M`, `MCLR_1M`, `MCLR_OVERNIGHT`, `BASE_RATE`, `BPLR`

### `deposit_category`
`fixed_deposit`, `senior_citizen_fd`, `savings_account`, `recurring_deposit`, `special_fd`

---

## Key Table Columns

### `rbi_policy_events`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK, default random | Unique event ID |
| `repo_rate` | `numeric(6,3)` | NOT NULL | Policy Repo Rate (%) |
| `sdf_rate` | `numeric(6,3)` | NOT NULL | Standing Deposit Facility Rate (%) |
| `msf_rate` | `numeric(6,3)` | NOT NULL | Marginal Standing Facility Rate (%) |
| `bank_rate` | `numeric(6,3)` | NOT NULL | Bank Rate (%) |
| `mpc_stance` | `text` | NOT NULL | e.g., `Neutral`, `Accommodative`, `Withdrawal of Accommodation` |
| `repo_delta_bps` | `integer` | NOT NULL | Change in Repo Rate in basis points (e.g., `-25`, `0`, `+50`) |
| `announcement_date` | `date` | NOT NULL | Date MPC announced the decision |
| `effective_date` | `date` | NOT NULL | Date rate became effective |
| `source_url` | `text` | NOT NULL | Official RBI press release URL |
| `verification_status` | `text` | NOT NULL | Always `officially_verified` for RBI releases |

### `lending_rates`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `benchmark_rate` | `numeric(6,3)` | NOT NULL | Underlying benchmark (e.g., EBLR 8.900%) |
| `spread_min` | `numeric(6,3)` | NOT NULL | Minimum contractual spread (%) |
| `spread_max` | `numeric(6,3)` | NOT NULL | Maximum published spread (%) |
| `effective_rate_min` | `numeric(6,3)` | NOT NULL | Lowest published borrower rate (%) |
| `effective_rate_max` | `numeric(6,3)` | NOT NULL | Highest published borrower rate (%) |
| `announcement_date` | `date` | NOT NULL | Date bank published the rate |
| `effective_date` | `date` | NOT NULL | Date rate applies from |

### `deposit_rates`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `tenure_label` | `text` | NOT NULL | Human-readable tenure (e.g., `1 year to < 2 years`) |
| `tenure_min_days` | `integer` | NOT NULL | Lower bound in days for sorting/filtering |
| `tenure_max_days` | `integer` | NOT NULL | Upper bound in days |
| `general_rate` | `numeric(6,3)` | NOT NULL | Rate for general public (%) |
| `senior_rate` | `numeric(6,3)` | NULL | Rate for resident senior citizens (%) |
| `is_callable` | `boolean` | NOT NULL, default true | Whether premature withdrawal is permitted |
| `payout_type` | `text` | NOT NULL | `cumulative`, `quarterly`, `monthly`, `at_maturity` |
| `min_deposit_inr` | `numeric(14,2)` | NULL | Minimum deposit requirement in INR |

### `announcements`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `delta_bps` | `integer` | NULL | `(revised_rate - previous_rate) * 100` |
| `canonical_url` | `text` | NULL | Normalized URL without tracking query params |
| `content_hash` | `text` | UNIQUE, NOT NULL | SHA-256 hash for idempotent ingestion |
| `customer_implication` | `text` | NOT NULL | Plain-English explanation of who is affected and how |

### `borrower_reports`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `client_hash` | `text` | NOT NULL | Daily-salted SHA-256 of client IP for rate limiting only |
| `status` | `text` | NOT NULL | `borrower_reported`, `awaiting_verification`, `officially_verified`, `rejected` |
