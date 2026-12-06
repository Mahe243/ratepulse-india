import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const institutions = pgTable(
  'institutions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    shortName: text('short_name').notNull(),
    category: text('category').notNull(), // central_bank | public_sector_bank | private_sector_bank | small_finance_bank | hfc_nbfc
    officialWebsite: text('official_website').notNull(),
    ratesPageUrl: text('rates_page_url').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('institutions_slug_uq').on(t.slug),
    index('institutions_active_idx').on(t.isActive),
  ],
);

export const institutionAliases = pgTable(
  'institution_aliases',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id')
      .notNull()
      .references(() => institutions.id, { onDelete: 'cascade' }),
    alias: text('alias').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('institution_aliases_alias_uq').on(t.alias),
    index('institution_aliases_inst_idx').on(t.institutionId),
  ],
);

export const rbiPolicyEvents = pgTable(
  'rbi_policy_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    repoRate: numeric('repo_rate', { precision: 6, scale: 3 }).notNull(),
    sdfRate: numeric('sdf_rate', { precision: 6, scale: 3 }).notNull(),
    msfRate: numeric('msf_rate', { precision: 6, scale: 3 }).notNull(),
    bankRate: numeric('bank_rate', { precision: 6, scale: 3 }).notNull(),
    mpcStance: text('mpc_stance').notNull(),
    repoDeltaBps: integer('repo_delta_bps').notNull().default(0),
    announcementDate: date('announcement_date').notNull(),
    effectiveDate: date('effective_date').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    sourceUrl: text('source_url').notNull(),
    sourceType: text('source_type').notNull().default('press_release'),
    sourceEvidence: text('source_evidence'),
    quotedText: text('quoted_text'),
    snapshotId: uuid('snapshot_id'),
    contentHash: text('content_hash'),
    verificationStatus: text('verification_status').notNull().default('officially_verified'),
    isReferenceFixture: boolean('is_reference_fixture').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('rbi_policy_events_ann_date_idx').on(t.announcementDate),
    index('rbi_policy_events_eff_date_idx').on(t.effectiveDate),
  ],
);

export const rateProducts = pgTable(
  'rate_products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id')
      .notNull()
      .references(() => institutions.id, { onDelete: 'cascade' }),
    productType: text('product_type').notNull(), // lending | deposit
    category: text('category').notNull(), // home_loan, car_loan, fixed_deposit, savings_account, etc.
    name: text('name').notNull(),
    description: text('description'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('rate_products_inst_cat_idx').on(t.institutionId, t.category)],
);

export const lendingBenchmarks = pgTable(
  'lending_benchmarks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id')
      .notNull()
      .references(() => institutions.id, { onDelete: 'cascade' }),
    benchmarkType: text('benchmark_type').notNull(), // EBLR | RLLR | MCLR_1Y | etc.
    benchmarkName: text('benchmark_name').notNull(),
    currentRate: numeric('current_rate', { precision: 6, scale: 3 }).notNull(),
    previousRate: numeric('previous_rate', { precision: 6, scale: 3 }),
    effectiveDate: date('effective_date').notNull(),
    announcementDate: date('announcement_date').notNull(),
    resetFrequency: text('reset_frequency').notNull().default('Quarterly'),
    verificationStatus: text('verification_status').notNull().default('officially_verified'),
    verificationMethod: text('verification_method').notNull().default('official_circular'),
    verifiedBy: text('verified_by'),
    sourceUrl: text('source_url').notNull(),
    sourceType: text('source_type').notNull().default('press_release'),
    sourceEvidence: text('source_evidence'),
    quotedText: text('quoted_text'),
    snapshotId: uuid('snapshot_id'),
    contentHash: text('content_hash'),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
    isReferenceFixture: boolean('is_reference_fixture').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('lending_benchmarks_inst_type_idx').on(t.institutionId, t.benchmarkType),
  ],
);

export const lendingRates = pgTable(
  'lending_rates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id')
      .notNull()
      .references(() => institutions.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => rateProducts.id, { onDelete: 'set null' }),
    benchmarkId: uuid('benchmark_id').references(() => lendingBenchmarks.id, {
      onDelete: 'set null',
    }),
    loanCategory: text('loan_category').notNull(),
    benchmarkType: text('benchmark_type').notNull(),
    benchmarkRate: numeric('benchmark_rate', { precision: 6, scale: 3 }).notNull(),
    previousRate: numeric('previous_rate', { precision: 6, scale: 3 }),
    isRepoLinked: boolean('is_repo_linked').notNull().default(false),
    benchmarkLinkedRepoRate: numeric('benchmark_linked_repo_rate', { precision: 6, scale: 3 }),
    validityDate: date('validity_date'),
    spreadMin: numeric('spread_min', { precision: 6, scale: 3 }),
    spreadMax: numeric('spread_max', { precision: 6, scale: 3 }),
    effectiveRateMin: numeric('effective_rate_min', { precision: 6, scale: 3 }),
    effectiveRateMax: numeric('effective_rate_max', { precision: 6, scale: 3 }),
    announcementDate: date('announcement_date').notNull(),
    effectiveDate: date('effective_date').notNull(),
    verificationStatus: text('verification_status').notNull().default('officially_verified'),
    verificationMethod: text('verification_method').notNull().default('official_circular'),
    verifiedBy: text('verified_by'),
    sourceUrl: text('source_url').notNull(),
    sourceType: text('source_type').notNull().default('press_release'),
    sourceEvidence: text('source_evidence'),
    quotedText: text('quoted_text'),
    snapshotId: uuid('snapshot_id'),
    contentHash: text('content_hash'),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
    notes: text('notes'),
    isReferenceFixture: boolean('is_reference_fixture').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('lending_rates_inst_cat_idx').on(t.institutionId, t.loanCategory),
    index('lending_rates_eff_date_idx').on(t.effectiveDate),
  ],
);

export const depositRates = pgTable(
  'deposit_rates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id')
      .notNull()
      .references(() => institutions.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => rateProducts.id, { onDelete: 'set null' }),
    depositCategory: text('deposit_category').notNull(),
    tenureLabel: text('tenure_label').notNull(),
    tenureMinDays: integer('tenure_min_days').notNull(),
    tenureMaxDays: integer('tenure_max_days').notNull(),
    generalRate: numeric('general_rate', { precision: 6, scale: 3 }).notNull(),
    seniorRate: numeric('senior_rate', { precision: 6, scale: 3 }),
    isCallable: boolean('is_callable').notNull().default(true),
    payoutType: text('payout_type').notNull().default('cumulative'),
    minDepositInr: numeric('min_deposit_inr', { precision: 14, scale: 2 }),
    announcementDate: date('announcement_date').notNull(),
    effectiveDate: date('effective_date').notNull(),
    validityDate: date('validity_date'),
    previousRate: numeric('previous_rate', { precision: 6, scale: 3 }),
    verificationStatus: text('verification_status').notNull().default('officially_verified'),
    verificationMethod: text('verification_method').notNull().default('official_circular'),
    verifiedBy: text('verified_by'),
    sourceUrl: text('source_url').notNull(),
    sourceType: text('source_type').notNull().default('press_release'),
    sourceEvidence: text('source_evidence'),
    quotedText: text('quoted_text'),
    snapshotId: uuid('snapshot_id'),
    contentHash: text('content_hash'),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
    notes: text('notes'),
    isReferenceFixture: boolean('is_reference_fixture').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('deposit_rates_inst_cat_idx').on(t.institutionId, t.depositCategory),
    index('deposit_rates_tenure_idx').on(t.tenureMinDays, t.tenureMaxDays),
  ],
);

export const announcements = pgTable(
  'announcements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id').references(() => institutions.id, {
      onDelete: 'set null',
    }),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    category: text('category').notNull(), // rbi_policy | lending_rate | deposit_rate
    productCategory: text('product_category').notNull(),
    benchmarkType: text('benchmark_type'),
    previousRate: numeric('previous_rate', { precision: 6, scale: 3 }),
    revisedRate: numeric('revised_rate', { precision: 6, scale: 3 }),
    deltaBps: integer('delta_bps'),
    announcementDate: date('announcement_date').notNull(),
    publicationDate: date('publication_date').notNull(),
    effectiveDate: date('effective_date'),
    customerCategory: text('customer_category').notNull().default('All Eligible Customers'),
    verificationStatus: text('verification_status').notNull().default('awaiting_verification'),
    summary: text('summary').notNull(),
    customerImplication: text('customer_implication').notNull(),
    canonicalUrl: text('canonical_url'),
    contentHash: text('content_hash').notNull(),
    eventClusterKey: text('event_cluster_key'),
    canonicalEventId: uuid('canonical_event_id'),
    isReferenceFixture: boolean('is_reference_fixture').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('announcements_slug_uq').on(t.slug),
    uniqueIndex('announcements_content_hash_uq').on(t.contentHash),
    index('announcements_status_date_idx').on(t.verificationStatus, t.announcementDate),
    index('announcements_inst_idx').on(t.institutionId),
  ],
);

export const announcementSources = pgTable(
  'announcement_sources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    announcementId: uuid('announcement_id')
      .notNull()
      .references(() => announcements.id, { onDelete: 'cascade' }),
    sourceUrl: text('source_url').notNull(),
    publisher: text('publisher').notNull(),
    sourceType: text('source_type').notNull(), // official_rbi | official_bank | exchange_disclosure | financial_news
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('announcement_sources_ann_idx').on(t.announcementId)],
);

export const sourceChecks = pgTable(
  'source_checks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id').references(() => institutions.id, {
      onDelete: 'set null',
    }),
    productCategory: text('product_category'),
    rbiEventId: uuid('rbi_event_id').references(() => rbiPolicyEvents.id, {
      onDelete: 'set null',
    }),
    sourceName: text('source_name').notNull(),
    sourceUrl: text('source_url').notNull(),
    sourceType: text('source_type').notNull(),
    status: text('status').notNull(), // success | failed | partial | needs_review
    itemsFound: integer('items_found').notNull().default(0),
    itemsIngested: integer('items_ingested').notNull().default(0),
    contentHash: text('content_hash'),
    errorMessage: text('error_message'),
    checkedAt: timestamp('checked_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('source_checks_checked_at_idx').on(t.checkedAt),
    index('source_checks_inst_prod_idx').on(t.institutionId, t.productCategory),
  ],
);

export const rateHistory = pgTable(
  'rate_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id')
      .notNull()
      .references(() => institutions.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => rateProducts.id, { onDelete: 'set null' }),
    announcementId: uuid('announcement_id').references(() => announcements.id, {
      onDelete: 'set null',
    }),
    rateKind: text('rate_kind').notNull(), // benchmark | lending | deposit
    label: text('label').notNull(),
    previousRate: numeric('previous_rate', { precision: 6, scale: 3 }),
    revisedRate: numeric('revised_rate', { precision: 6, scale: 3 }).notNull(),
    deltaBps: integer('delta_bps'),
    effectiveDate: date('effective_date').notNull(),
    verificationStatus: text('verification_status').notNull(),
    sourceUrl: text('source_url').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('rate_history_inst_eff_idx').on(t.institutionId, t.effectiveDate)],
);

export const borrowerReports = pgTable(
  'borrower_reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id')
      .notNull()
      .references(() => institutions.id, { onDelete: 'cascade' }),
    reportType: text('report_type').notNull(),
    productCategory: text('product_category').notNull(),
    benchmarkType: text('benchmark_type'),
    previousRate: numeric('previous_rate', { precision: 6, scale: 3 }).notNull(),
    revisedRate: numeric('revised_rate', { precision: 6, scale: 3 }).notNull(),
    effectiveDate: date('effective_date').notNull(),
    supportingUrl: text('supporting_url'),
    notes: text('notes'),
    clientHash: text('client_hash').notNull(),
    status: text('status').notNull().default('borrower_reported'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('borrower_reports_inst_status_idx').on(t.institutionId, t.status),
    index('borrower_reports_client_created_idx').on(t.clientHash, t.createdAt),
  ],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actor: text('actor').notNull(), // admin | cron_worker | system
    action: text('action').notNull(),
    targetTable: text('target_table').notNull(),
    targetId: uuid('target_id'),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('audit_logs_created_idx').on(t.createdAt)],
);

export const sourceSnapshots = pgTable(
  'source_snapshots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id').references(() => institutions.id, {
      onDelete: 'set null',
    }),
    productCategory: text('product_category'),
    sourceType: text('source_type').notNull(), // rate_card | exchange_filing | press_release | circular_pdf | media
    sourceUrl: text('source_url').notNull(),
    retrievedAt: timestamp('retrieved_at', { withTimezone: true }).defaultNow().notNull(),
    retrievalStatus: text('retrieval_status').notNull(), // success | failed
    httpStatus: integer('http_status'),
    contentType: text('content_type'),
    contentExcerpt: text('content_excerpt'),
    contentHash: text('content_hash'),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('source_snapshots_inst_prod_idx').on(t.institutionId, t.productCategory),
    index('source_snapshots_retrieved_idx').on(t.retrievedAt),
  ],
);

export const bankSourceMonitors = pgTable(
  'bank_source_monitors',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionId: uuid('institution_id')
      .notNull()
      .references(() => institutions.id, { onDelete: 'cascade' }),
    productCategory: text('product_category').notNull(),
    sourceType: text('source_type').notNull(),
    sourceName: text('source_name').notNull(),
    sourceUrl: text('source_url').notNull(),
    monitoringEnabled: boolean('monitoring_enabled').notNull().default(true),
    lastAttemptedAt: timestamp('last_attempted_at', { withTimezone: true }),
    lastSuccessfulAt: timestamp('last_successful_at', { withTimezone: true }),
    lastError: text('last_error'),
    lastContentHash: text('last_content_hash'),
    latestSnapshotId: uuid('latest_snapshot_id').references(() => sourceSnapshots.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('bank_source_monitors_inst_prod_url_uq').on(
      t.institutionId,
      t.productCategory,
      t.sourceUrl,
    ),
  ],
);

export const feedbackEvents = pgTable(
  'feedback_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    context: text('context').notNull(),
    helpful: boolean('helpful').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('feedback_events_created_idx').on(t.createdAt)],
);

export const pageVisits = pgTable(
  'page_visits',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    visitDate: date('visit_date').notNull(),
    path: text('path').notNull(),
    visitorHash: text('visitor_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('page_visits_date_path_idx').on(t.visitDate, t.path),
    index('page_visits_date_visitor_idx').on(t.visitDate, t.visitorHash),
  ],
);
