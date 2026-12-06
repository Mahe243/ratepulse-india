import { and, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { createDb, type Database } from '../../db';
import {
  announcementSources,
  announcements,
  depositRates,
  feedbackEvents,
  institutions,
  lendingBenchmarks,
  lendingRates,
  rateHistory,
  rbiPolicyEvents,
  sourceChecks,
} from '../../db/schema';
import type { DataStatusSummary, OverviewBankSummaryCounts } from '../../domain/types';
import {
  announcementsQuerySchema,
  depositRatesQuerySchema,
  lendingRatesQuerySchema,
} from '../../domain/validation/schemas';
import { evaluateDataStatus } from '../services/dataStatus';
import type { WorkerEnv } from '../types';

export const publicRoutes = new Hono<{ Bindings: WorkerEnv }>();

function getDbOrNull(env: WorkerEnv): Database | null {
  if (!env.DATABASE_URL) return null;
  return createDb(env.DATABASE_URL);
}

const LENDING_PRODUCT_CATEGORIES = [
  'home_loan',
  'car_loan',
  'personal_loan',
  'education_loan',
  'lap',
  'msme_business',
  'lending',
];

const DEPOSIT_PRODUCT_CATEGORIES = [
  'fixed_deposit',
  'senior_citizen_fd',
  'savings_account',
  'recurring_deposit',
  'special_fd',
  'deposit',
];

async function getScopeDataStatus(
  db: Database,
  opts: {
    institutionSlug?: string;
    productCategory?: string;
    productCategories?: string[];
    hasRateRecords: boolean;
    latestRecordDate?: string | null;
    previousRate?: string | null;
    revisedRate?: string | null;
    effectiveDate?: string | null;
    validityDate?: string | null;
    isRepoLinked?: boolean;
    benchmarkLinkedRepoRate?: number | null;
    sourceTypeFilter?: string;
  },
): Promise<DataStatusSummary> {
  const [latestRbi] = await db
    .select({
      id: rbiPolicyEvents.id,
      announcementDate: rbiPolicyEvents.announcementDate,
      repoRate: rbiPolicyEvents.repoRate,
    })
    .from(rbiPolicyEvents)
    .orderBy(desc(rbiPolicyEvents.announcementDate))
    .limit(1);

  let instId: string | null = null;
  if (opts.institutionSlug) {
    const [inst] = await db
      .select({ id: institutions.id })
      .from(institutions)
      .where(eq(institutions.slug, opts.institutionSlug))
      .limit(1);
    instId = inst?.id ?? null;
  }

  const attemptConditions = [ne(sourceChecks.sourceType, 'financial_news')];
  if (instId) attemptConditions.push(eq(sourceChecks.institutionId, instId));
  if (opts.productCategory) {
    attemptConditions.push(eq(sourceChecks.productCategory, opts.productCategory));
  } else if (opts.productCategories && opts.productCategories.length > 0) {
    attemptConditions.push(inArray(sourceChecks.productCategory, opts.productCategories));
  }
  if (opts.sourceTypeFilter) {
    attemptConditions.push(eq(sourceChecks.sourceType, opts.sourceTypeFilter));
  }

  const [latestAttempt] = await db
    .select({
      status: sourceChecks.status,
      checkedAt: sourceChecks.checkedAt,
      sourceUrl: sourceChecks.sourceUrl,
      sourceType: sourceChecks.sourceType,
      errorMessage: sourceChecks.errorMessage,
      rbiEventId: sourceChecks.rbiEventId,
    })
    .from(sourceChecks)
    .where(and(...attemptConditions))
    .orderBy(desc(sourceChecks.checkedAt))
    .limit(1);

  const successConditions = [...attemptConditions, eq(sourceChecks.status, 'success')];
  const [latestSuccess] = await db
    .select({
      checkedAt: sourceChecks.checkedAt,
      sourceUrl: sourceChecks.sourceUrl,
      sourceType: sourceChecks.sourceType,
      rbiEventId: sourceChecks.rbiEventId,
    })
    .from(sourceChecks)
    .where(and(...successConditions))
    .orderBy(desc(sourceChecks.checkedAt))
    .limit(1);

  const hasRecentRateChange = Boolean(
    opts.hasRateRecords &&
      opts.latestRecordDate &&
      latestRbi &&
      opts.latestRecordDate >= latestRbi.announcementDate,
  );

  return evaluateDataStatus({
    institutionSlug: opts.institutionSlug,
    productCategory: opts.productCategory,
    hasRateRecords: opts.hasRateRecords,
    hasRecentRateChange,
    previousRate: opts.previousRate,
    revisedRate: opts.revisedRate,
    effectiveDate: opts.effectiveDate,
    validityDate: opts.validityDate,
    isRepoLinked: opts.isRepoLinked,
    benchmarkLinkedRepoRate: opts.benchmarkLinkedRepoRate,
    latestAttempt: latestAttempt ?? null,
    latestSuccess: latestSuccess ?? null,
    latestRbiEvent: latestRbi
      ? {
          id: latestRbi.id,
          announcementDate: latestRbi.announcementDate,
          repoRate: Number(latestRbi.repoRate),
        }
      : null,
  });
}

publicRoutes.get('/health', async (c) => {
  const db = getDbOrNull(c.env);
  if (!db) {
    return c.json({ ok: true, status: 'degraded', timestamp: new Date().toISOString() });
  }

  try {
    await db.execute(sql`SELECT 1`);
    return c.json({ ok: true, status: 'healthy', timestamp: new Date().toISOString() });
  } catch {
    return c.json({ ok: false, status: 'unavailable', timestamp: new Date().toISOString() }, 503);
  }
});

publicRoutes.get('/institutions', async (c) => {
  const db = getDbOrNull(c.env);
  if (!db) return c.json({ institutions: [] });

  const rows = await db
    .select()
    .from(institutions)
    .where(eq(institutions.isActive, true))
    .orderBy(institutions.name);

  c.header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  return c.json({ institutions: rows });
});

publicRoutes.get('/overview', async (c) => {
  const db = getDbOrNull(c.env);
  if (!db) {
    return c.json({
      dataStatus: evaluateDataStatus({
        hasRateRecords: false,
        hasRecentRateChange: false,
        latestAttempt: null,
        latestSuccess: null,
        latestRbiEvent: null,
      }),
      bankSummaryCounts: null,
      latestRbiPolicy: null,
      recentLendingUpdates: [],
      recentDepositUpdates: [],
      recentAnnouncements: [],
    });
  }

  const [latestRbi, recentAnn, allBanks, allLending, recentDeposits] = await Promise.all([
    db.select().from(rbiPolicyEvents).orderBy(desc(rbiPolicyEvents.announcementDate)).limit(1),
    db
      .select({
        id: announcements.id,
        slug: announcements.slug,
        title: announcements.title,
        category: announcements.category,
        productCategory: announcements.productCategory,
        benchmarkType: announcements.benchmarkType,
        previousRate: announcements.previousRate,
        revisedRate: announcements.revisedRate,
        deltaBps: announcements.deltaBps,
        announcementDate: announcements.announcementDate,
        effectiveDate: announcements.effectiveDate,
        verificationStatus: announcements.verificationStatus,
        canonicalUrl: announcements.canonicalUrl,
        isReferenceFixture: announcements.isReferenceFixture,
        institutionName: institutions.name,
        institutionShortName: institutions.shortName,
        institutionSlug: institutions.slug,
      })
      .from(announcements)
      .leftJoin(institutions, eq(announcements.institutionId, institutions.id))
      .where(and(ne(announcements.verificationStatus, 'rejected'), isNull(announcements.canonicalEventId)))
      .orderBy(desc(announcements.announcementDate), desc(announcements.createdAt))
      .limit(8),
    db
      .select()
      .from(institutions)
      .where(and(eq(institutions.isActive, true), ne(institutions.category, 'central_bank')))
      .orderBy(institutions.name),
    db
      .select({
        id: lendingRates.id,
        institutionId: lendingRates.institutionId,
        loanCategory: lendingRates.loanCategory,
        benchmarkType: lendingRates.benchmarkType,
        benchmarkRate: lendingRates.benchmarkRate,
        previousRate: lendingRates.previousRate,
        isRepoLinked: lendingRates.isRepoLinked,
        benchmarkLinkedRepoRate: lendingRates.benchmarkLinkedRepoRate,
        validityDate: lendingRates.validityDate,
        effectiveRateMin: lendingRates.effectiveRateMin,
        effectiveRateMax: lendingRates.effectiveRateMax,
        announcementDate: lendingRates.announcementDate,
        effectiveDate: lendingRates.effectiveDate,
        verificationStatus: lendingRates.verificationStatus,
        sourceUrl: lendingRates.sourceUrl,
        isReferenceFixture: lendingRates.isReferenceFixture,
        institutionName: institutions.name,
        institutionShortName: institutions.shortName,
        institutionSlug: institutions.slug,
      })
      .from(lendingRates)
      .innerJoin(institutions, eq(lendingRates.institutionId, institutions.id))
      .where(ne(lendingRates.verificationStatus, 'rejected'))
      .orderBy(desc(lendingRates.effectiveDate)),
    db
      .select({
        id: depositRates.id,
        depositCategory: depositRates.depositCategory,
        tenureLabel: depositRates.tenureLabel,
        generalRate: depositRates.generalRate,
        seniorRate: depositRates.seniorRate,
        effectiveDate: depositRates.effectiveDate,
        verificationStatus: depositRates.verificationStatus,
        sourceUrl: depositRates.sourceUrl,
        isReferenceFixture: depositRates.isReferenceFixture,
        institutionName: institutions.name,
        institutionShortName: institutions.shortName,
        institutionSlug: institutions.slug,
      })
      .from(depositRates)
      .innerJoin(institutions, eq(depositRates.institutionId, institutions.id))
      .where(ne(depositRates.verificationStatus, 'rejected'))
      .orderBy(desc(depositRates.effectiveDate))
      .limit(6),
  ]);

  // Compute bank-level state summary across all active banks
  const counts: OverviewBankSummaryCounts = {
    totalBanks: allBanks.length,
    rateChanged: 0,
    checkedUnchanged: 0,
    sourceStale: 0,
    expired: 0,
    notCheckedSinceEvent: 0,
    checkFailed: 0,
    noDataYet: 0,
  };

  for (const bank of allBanks) {
    const bankRows = allLending.filter((r) => r.institutionId === bank.id);
    const primaryRow = bankRows.find((r) => r.isRepoLinked) ?? bankRows[0];
    const st = await getScopeDataStatus(db, {
      institutionSlug: bank.slug,
      productCategories: LENDING_PRODUCT_CATEGORIES,
      hasRateRecords: bankRows.length > 0,
      latestRecordDate: primaryRow?.announcementDate ?? null,
      previousRate: primaryRow?.previousRate ?? null,
      revisedRate: primaryRow?.benchmarkRate ?? null,
      effectiveDate: primaryRow?.effectiveDate ?? null,
      validityDate: primaryRow?.validityDate ?? null,
      isRepoLinked: primaryRow?.isRepoLinked ?? false,
      benchmarkLinkedRepoRate:
        primaryRow?.benchmarkLinkedRepoRate !== null && primaryRow?.benchmarkLinkedRepoRate !== undefined
          ? Number(primaryRow.benchmarkLinkedRepoRate)
          : null,
      sourceTypeFilter: 'official_bank',
    });

    if (st.status === 'RATE_CHANGED') counts.rateChanged++;
    else if (st.status === 'CHECKED_UNCHANGED') counts.checkedUnchanged++;
    else if (st.status === 'SOURCE_STALE') counts.sourceStale++;
    else if (st.status === 'EXPIRED') counts.expired++;
    else if (st.status === 'NOT_CHECKED_SINCE_EVENT') counts.notCheckedSinceEvent++;
    else if (st.status === 'CHECK_FAILED') counts.checkFailed++;
    else counts.noDataYet++;
  }

  const [lendingStatus, depositStatus, rbiStatus] = await Promise.all([
    getScopeDataStatus(db, {
      productCategories: LENDING_PRODUCT_CATEGORIES,
      hasRateRecords: allLending.length > 0,
      latestRecordDate: allLending[0]?.effectiveDate ?? null,
      sourceTypeFilter: 'official_bank',
    }),
    getScopeDataStatus(db, {
      productCategories: DEPOSIT_PRODUCT_CATEGORIES,
      hasRateRecords: recentDeposits.length > 0,
      latestRecordDate: recentDeposits[0]?.effectiveDate ?? null,
      sourceTypeFilter: 'official_bank',
    }),
    getScopeDataStatus(db, {
      institutionSlug: 'rbi',
      productCategory: 'policy_rate',
      hasRateRecords: latestRbi.length > 0,
      latestRecordDate: latestRbi[0]?.announcementDate ?? null,
      sourceTypeFilter: 'official_rbi',
    }),
  ]);

  const summaryParts: string[] = [];
  if (counts.rateChanged > 0) summaryParts.push(`${counts.rateChanged} revised`);
  if (counts.sourceStale > 0) summaryParts.push(`${counts.sourceStale} stale`);
  if (counts.expired > 0) summaryParts.push(`${counts.expired} expired`);
  if (counts.checkedUnchanged > 0) summaryParts.push(`${counts.checkedUnchanged} unchanged`);
  if (counts.notCheckedSinceEvent > 0) summaryParts.push(`${counts.notCheckedSinceEvent} pending re-check`);
  if (counts.checkFailed > 0) summaryParts.push(`${counts.checkFailed} check failed`);
  if (counts.noDataYet > 0) summaryParts.push(`${counts.noDataYet} not tracked yet`);

  const dataStatus: DataStatusSummary = {
    ...lendingStatus,
    message:
      allLending.length === 0 && recentDeposits.length === 0
        ? "We don't track this yet."
        : `Across ${counts.totalBanks} monitored banks: ${summaryParts.join(', ')}.`,
  };

  // Mask expired/stale effective ranges in overview list
  const recentLendingUpdates = allLending.slice(0, 6).map((r) => {
    const isExpired = Boolean(r.validityDate && r.validityDate < new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));
    const isStale = Boolean(
      r.isRepoLinked &&
        r.benchmarkLinkedRepoRate !== null &&
        latestRbi[0] &&
        Math.abs(Number(r.benchmarkLinkedRepoRate) - Number(latestRbi[0].repoRate)) > 0.001,
    );
    return {
      ...r,
      effectiveRateMin: isExpired || isStale ? null : r.effectiveRateMin,
      effectiveRateMax: isExpired || isStale ? null : r.effectiveRateMax,
    };
  });

  c.header('Cache-Control', 'public, max-age=180, stale-while-revalidate=300');
  return c.json({
    dataStatus,
    bankSummaryCounts: counts,
    lendingStatus,
    depositStatus,
    rbiStatus,
    latestRbiPolicy: latestRbi[0] ?? null,
    recentAnnouncements: recentAnn,
    recentLendingUpdates,
    recentDepositUpdates: recentDeposits,
  });
});

publicRoutes.get('/rbi', async (c) => {
  const db = getDbOrNull(c.env);
  if (!db) {
    return c.json({
      dataStatus: evaluateDataStatus({
        institutionSlug: 'rbi',
        productCategory: 'policy_rate',
        hasRateRecords: false,
        hasRecentRateChange: false,
        latestAttempt: null,
        latestSuccess: null,
        latestRbiEvent: null,
      }),
      events: [],
    });
  }

  const events = await db
    .select()
    .from(rbiPolicyEvents)
    .orderBy(desc(rbiPolicyEvents.announcementDate), desc(rbiPolicyEvents.effectiveDate));

  const dataStatus = await getScopeDataStatus(db, {
    institutionSlug: 'rbi',
    productCategory: 'policy_rate',
    hasRateRecords: events.length > 0,
    latestRecordDate: events[0]?.announcementDate ?? null,
    revisedRate: events[0]?.repoRate ?? null,
    effectiveDate: events[0]?.effectiveDate ?? null,
    sourceTypeFilter: 'official_rbi',
  });

  c.header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  return c.json({ dataStatus, events });
});

publicRoutes.get('/rates/lending', async (c) => {
  const parsed = lendingRatesQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json({ error: 'Invalid query parameters', details: parsed.error.flatten() }, 400);
  }

  const db = getDbOrNull(c.env);
  if (!db) {
    return c.json({
      dataStatus: evaluateDataStatus({
        institutionSlug: parsed.data.institutionSlug,
        productCategory: parsed.data.loanCategory ?? 'lending',
        hasRateRecords: false,
        hasRecentRateChange: false,
        latestAttempt: null,
        latestSuccess: null,
        latestRbiEvent: null,
      }),
      rates: [],
      benchmarks: [],
    });
  }

  const conditions = [ne(lendingRates.verificationStatus, 'rejected')];
  if (parsed.data.institutionSlug) conditions.push(eq(institutions.slug, parsed.data.institutionSlug));
  if (parsed.data.loanCategory) conditions.push(eq(lendingRates.loanCategory, parsed.data.loanCategory));
  if (parsed.data.benchmarkType) conditions.push(eq(lendingRates.benchmarkType, parsed.data.benchmarkType));
  if (parsed.data.verificationStatus) {
    conditions.push(eq(lendingRates.verificationStatus, parsed.data.verificationStatus));
  }

  const [rates, benchmarks] = await Promise.all([
    db
      .select({
        id: lendingRates.id,
        loanCategory: lendingRates.loanCategory,
        benchmarkType: lendingRates.benchmarkType,
        benchmarkRate: lendingRates.benchmarkRate,
        previousRate: lendingRates.previousRate,
        isRepoLinked: lendingRates.isRepoLinked,
        benchmarkLinkedRepoRate: lendingRates.benchmarkLinkedRepoRate,
        validityDate: lendingRates.validityDate,
        spreadMin: lendingRates.spreadMin,
        spreadMax: lendingRates.spreadMax,
        effectiveRateMin: lendingRates.effectiveRateMin,
        effectiveRateMax: lendingRates.effectiveRateMax,
        announcementDate: lendingRates.announcementDate,
        effectiveDate: lendingRates.effectiveDate,
        verificationStatus: lendingRates.verificationStatus,
        verificationMethod: lendingRates.verificationMethod,
        verifiedBy: lendingRates.verifiedBy,
        sourceUrl: lendingRates.sourceUrl,
        sourceType: lendingRates.sourceType,
        sourceEvidence: lendingRates.sourceEvidence,
        lastCheckedAt: lendingRates.lastCheckedAt,
        notes: lendingRates.notes,
        isReferenceFixture: lendingRates.isReferenceFixture,
        institutionId: institutions.id,
        institutionSlug: institutions.slug,
        institutionName: institutions.name,
        institutionShortName: institutions.shortName,
      })
      .from(lendingRates)
      .innerJoin(institutions, eq(lendingRates.institutionId, institutions.id))
      .where(and(...conditions))
      .orderBy(desc(lendingRates.effectiveDate), institutions.name),
    db
      .select({
        id: lendingBenchmarks.id,
        benchmarkType: lendingBenchmarks.benchmarkType,
        benchmarkName: lendingBenchmarks.benchmarkName,
        currentRate: lendingBenchmarks.currentRate,
        previousRate: lendingBenchmarks.previousRate,
        effectiveDate: lendingBenchmarks.effectiveDate,
        resetFrequency: lendingBenchmarks.resetFrequency,
        verificationStatus: lendingBenchmarks.verificationStatus,
        sourceUrl: lendingBenchmarks.sourceUrl,
        isReferenceFixture: lendingBenchmarks.isReferenceFixture,
        institutionSlug: institutions.slug,
        institutionName: institutions.name,
      })
      .from(lendingBenchmarks)
      .innerJoin(institutions, eq(lendingBenchmarks.institutionId, institutions.id))
      .orderBy(institutions.name),
  ]);

  const enrichedRates = await Promise.all(
    rates.map(async (r) => {
      const rowStatus = await getScopeDataStatus(db, {
        institutionSlug: r.institutionSlug,
        productCategory: r.loanCategory,
        hasRateRecords: true,
        latestRecordDate: r.announcementDate,
        previousRate: r.previousRate,
        revisedRate: r.benchmarkRate,
        effectiveDate: r.effectiveDate,
        validityDate: r.validityDate,
        isRepoLinked: r.isRepoLinked,
        benchmarkLinkedRepoRate:
          r.benchmarkLinkedRepoRate !== null ? Number(r.benchmarkLinkedRepoRate) : null,
        sourceTypeFilter: 'official_bank',
      });

      const hideOutdated = rowStatus.status === 'EXPIRED' || rowStatus.status === 'SOURCE_STALE';
      return {
        ...r,
        rowStatus,
        effectiveRateMin: hideOutdated ? null : r.effectiveRateMin,
        effectiveRateMax: hideOutdated ? null : r.effectiveRateMax,
      };
    }),
  );

  const firstRow = enrichedRates[0];
  const dataStatus = await getScopeDataStatus(db, {
    institutionSlug: parsed.data.institutionSlug,
    productCategory: parsed.data.loanCategory,
    productCategories: parsed.data.loanCategory ? undefined : LENDING_PRODUCT_CATEGORIES,
    hasRateRecords: rates.length > 0,
    latestRecordDate: firstRow?.announcementDate ?? null,
    previousRate: firstRow?.previousRate ?? null,
    revisedRate: firstRow?.benchmarkRate ?? null,
    effectiveDate: firstRow?.effectiveDate ?? null,
    validityDate: firstRow?.validityDate ?? null,
    isRepoLinked: firstRow?.isRepoLinked ?? false,
    benchmarkLinkedRepoRate:
      firstRow?.benchmarkLinkedRepoRate !== null && firstRow?.benchmarkLinkedRepoRate !== undefined
        ? Number(firstRow.benchmarkLinkedRepoRate)
        : null,
    sourceTypeFilter: 'official_bank',
  });

  c.header('Cache-Control', 'public, max-age=180, stale-while-revalidate=300');
  return c.json({ dataStatus, rates: enrichedRates, benchmarks });
});

publicRoutes.get('/rates/deposits', async (c) => {
  const parsed = depositRatesQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json({ error: 'Invalid query parameters', details: parsed.error.flatten() }, 400);
  }

  const db = getDbOrNull(c.env);
  if (!db) {
    return c.json({
      dataStatus: evaluateDataStatus({
        institutionSlug: parsed.data.institutionSlug,
        productCategory: parsed.data.depositCategory ?? 'deposit',
        hasRateRecords: false,
        hasRecentRateChange: false,
        latestAttempt: null,
        latestSuccess: null,
        latestRbiEvent: null,
      }),
      rates: [],
    });
  }

  const conditions = [ne(depositRates.verificationStatus, 'rejected')];
  if (parsed.data.institutionSlug) conditions.push(eq(institutions.slug, parsed.data.institutionSlug));
  if (parsed.data.depositCategory) {
    conditions.push(eq(depositRates.depositCategory, parsed.data.depositCategory));
  }
  if (parsed.data.payoutType) conditions.push(eq(depositRates.payoutType, parsed.data.payoutType));

  const rates = await db
    .select({
      id: depositRates.id,
      depositCategory: depositRates.depositCategory,
      tenureLabel: depositRates.tenureLabel,
      tenureMinDays: depositRates.tenureMinDays,
      tenureMaxDays: depositRates.tenureMaxDays,
      generalRate: depositRates.generalRate,
      seniorRate: depositRates.seniorRate,
      previousRate: depositRates.previousRate,
      validityDate: depositRates.validityDate,
      isCallable: depositRates.isCallable,
      payoutType: depositRates.payoutType,
      minDepositInr: depositRates.minDepositInr,
      announcementDate: depositRates.announcementDate,
      effectiveDate: depositRates.effectiveDate,
      verificationStatus: depositRates.verificationStatus,
      verificationMethod: depositRates.verificationMethod,
      verifiedBy: depositRates.verifiedBy,
      sourceUrl: depositRates.sourceUrl,
      sourceType: depositRates.sourceType,
      sourceEvidence: depositRates.sourceEvidence,
      lastCheckedAt: depositRates.lastCheckedAt,
      notes: depositRates.notes,
      isReferenceFixture: depositRates.isReferenceFixture,
      institutionSlug: institutions.slug,
      institutionName: institutions.name,
      institutionShortName: institutions.shortName,
    })
    .from(depositRates)
    .innerJoin(institutions, eq(depositRates.institutionId, institutions.id))
    .where(and(...conditions))
    .orderBy(depositRates.tenureMinDays, desc(depositRates.generalRate));

  const enrichedRates = await Promise.all(
    rates.map(async (r) => {
      const rowStatus = await getScopeDataStatus(db, {
        institutionSlug: r.institutionSlug,
        productCategory: r.depositCategory,
        hasRateRecords: true,
        latestRecordDate: r.announcementDate,
        previousRate: r.previousRate,
        revisedRate: r.generalRate,
        effectiveDate: r.effectiveDate,
        validityDate: r.validityDate,
        sourceTypeFilter: 'official_bank',
      });
      return { ...r, rowStatus };
    }),
  );

  const dataStatus = await getScopeDataStatus(db, {
    institutionSlug: parsed.data.institutionSlug,
    productCategory: parsed.data.depositCategory,
    productCategories: parsed.data.depositCategory ? undefined : DEPOSIT_PRODUCT_CATEGORIES,
    hasRateRecords: rates.length > 0,
    latestRecordDate: rates[0]?.announcementDate ?? null,
    sourceTypeFilter: 'official_bank',
  });

  c.header('Cache-Control', 'public, max-age=180, stale-while-revalidate=300');
  return c.json({ dataStatus, rates: enrichedRates });
});

publicRoutes.get('/announcements', async (c) => {
  const parsed = announcementsQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json({ error: 'Invalid query parameters', details: parsed.error.flatten() }, 400);
  }

  const db = getDbOrNull(c.env);
  if (!db) {
    return c.json({ announcements: [] });
  }

  const conditions = [
    ne(announcements.verificationStatus, 'rejected'),
    isNull(announcements.canonicalEventId),
  ];
  if (parsed.data.institutionSlug) conditions.push(eq(institutions.slug, parsed.data.institutionSlug));
  if (parsed.data.verificationStatus) {
    conditions.push(eq(announcements.verificationStatus, parsed.data.verificationStatus));
  }
  if (parsed.data.category) conditions.push(eq(announcements.category, parsed.data.category));

  const rows = await db
    .select({
      id: announcements.id,
      slug: announcements.slug,
      title: announcements.title,
      category: announcements.category,
      productCategory: announcements.productCategory,
      benchmarkType: announcements.benchmarkType,
      previousRate: announcements.previousRate,
      revisedRate: announcements.revisedRate,
      deltaBps: announcements.deltaBps,
      announcementDate: announcements.announcementDate,
      publicationDate: announcements.publicationDate,
      effectiveDate: announcements.effectiveDate,
      customerCategory: announcements.customerCategory,
      verificationStatus: announcements.verificationStatus,
      summary: announcements.summary,
      canonicalUrl: announcements.canonicalUrl,
      isReferenceFixture: announcements.isReferenceFixture,
      institutionSlug: institutions.slug,
      institutionName: institutions.name,
      institutionShortName: institutions.shortName,
    })
    .from(announcements)
    .leftJoin(institutions, eq(announcements.institutionId, institutions.id))
    .where(and(...conditions))
    .orderBy(desc(announcements.announcementDate), desc(announcements.createdAt))
    .limit(parsed.data.limit);

  c.header('Cache-Control', 'public, max-age=180, stale-while-revalidate=300');
  return c.json({ announcements: rows });
});

publicRoutes.get('/announcements/:slug', async (c) => {
  const slug = c.req.param('slug');
  const db = getDbOrNull(c.env);
  if (!db) {
    return c.json({ error: 'Service temporarily unavailable' }, 503);
  }

  const [row] = await db
    .select({
      id: announcements.id,
      slug: announcements.slug,
      title: announcements.title,
      category: announcements.category,
      productCategory: announcements.productCategory,
      benchmarkType: announcements.benchmarkType,
      previousRate: announcements.previousRate,
      revisedRate: announcements.revisedRate,
      deltaBps: announcements.deltaBps,
      announcementDate: announcements.announcementDate,
      publicationDate: announcements.publicationDate,
      effectiveDate: announcements.effectiveDate,
      customerCategory: announcements.customerCategory,
      verificationStatus: announcements.verificationStatus,
      summary: announcements.summary,
      customerImplication: announcements.customerImplication,
      canonicalUrl: announcements.canonicalUrl,
      isReferenceFixture: announcements.isReferenceFixture,
      institutionId: announcements.institutionId,
      institutionSlug: institutions.slug,
      institutionName: institutions.name,
    })
    .from(announcements)
    .leftJoin(institutions, eq(announcements.institutionId, institutions.id))
    .where(eq(announcements.slug, slug))
    .limit(1);

  if (!row) {
    return c.json({ error: 'Announcement not found' }, 404);
  }

  const [sources, relatedArticles, history] = await Promise.all([
    db.select().from(announcementSources).where(eq(announcementSources.announcementId, row.id)),
    db
      .select({
        id: announcements.id,
        slug: announcements.slug,
        title: announcements.title,
        canonicalUrl: announcements.canonicalUrl,
        verificationStatus: announcements.verificationStatus,
        announcementDate: announcements.announcementDate,
      })
      .from(announcements)
      .where(eq(announcements.canonicalEventId, row.id)),
    row.institutionId
      ? db
          .select()
          .from(rateHistory)
          .where(eq(rateHistory.institutionId, row.institutionId))
          .orderBy(desc(rateHistory.effectiveDate))
          .limit(10)
      : Promise.resolve([]),
  ]);

  return c.json({ announcement: row, sources, relatedArticles, history });
});

publicRoutes.get('/transmission', async (c) => {
  const db = getDbOrNull(c.env);
  if (!db) {
    return c.json({ rbiEvent: null, rows: [], passedCount: 0, totalBanks: 0 });
  }

  const [latestRbi] = await db
    .select()
    .from(rbiPolicyEvents)
    .orderBy(desc(rbiPolicyEvents.announcementDate))
    .limit(1);

  const [allBanks, allLending] = await Promise.all([
    db
      .select()
      .from(institutions)
      .where(and(eq(institutions.isActive, true), ne(institutions.category, 'central_bank')))
      .orderBy(institutions.name),
    db
      .select()
      .from(lendingRates)
      .where(ne(lendingRates.verificationStatus, 'rejected'))
      .orderBy(desc(lendingRates.effectiveDate)),
  ]);

  const STATUS_ORDER: Record<string, number> = {
    RATE_CHANGED: 1,
    NOT_CHECKED_SINCE_EVENT: 2,
    CHECKED_UNCHANGED: 2,
    SOURCE_STALE: 3,
    EXPIRED: 3,
    CHECK_FAILED: 4,
    NO_DATA_YET: 4,
  };

  const rows = await Promise.all(
    allBanks.map(async (bank) => {
      const bankRows = allLending.filter((r) => r.institutionId === bank.id);
      const primary = bankRows.find((r) => r.isRepoLinked) ?? bankRows[0] ?? null;

      const rowStatus = await getScopeDataStatus(db, {
        institutionSlug: bank.slug,
        productCategories: LENDING_PRODUCT_CATEGORIES,
        hasRateRecords: bankRows.length > 0,
        latestRecordDate: primary?.announcementDate ?? null,
        previousRate: primary?.previousRate ?? null,
        revisedRate: primary?.benchmarkRate ?? null,
        effectiveDate: primary?.effectiveDate ?? null,
        validityDate: primary?.validityDate ?? null,
        isRepoLinked: primary?.isRepoLinked ?? false,
        benchmarkLinkedRepoRate:
          primary?.benchmarkLinkedRepoRate !== null && primary?.benchmarkLinkedRepoRate !== undefined
            ? Number(primary.benchmarkLinkedRepoRate)
            : null,
        sourceTypeFilter: 'official_bank',
      });

      const prevNum = primary?.previousRate ? Number(primary.previousRate) : null;
      const currNum = primary ? Number(primary.benchmarkRate) : null;
      const deltaBps =
        prevNum !== null && currNum !== null ? Math.round((currNum - prevNum) * 100) : null;

      const daysSinceRbi =
        latestRbi && primary
          ? Math.round(
              (new Date(primary.effectiveDate).getTime() -
                new Date(latestRbi.announcementDate).getTime()) /
                (24 * 60 * 60 * 1000),
            )
          : null;

      const hideOutdated = rowStatus.status === 'EXPIRED' || rowStatus.status === 'SOURCE_STALE';

      return {
        institutionSlug: bank.slug,
        institutionName: bank.name,
        institutionShortName: bank.shortName,
        benchmarkType: primary?.benchmarkType ?? null,
        previousRate: primary?.previousRate ?? null,
        revisedRate: hideOutdated ? null : (primary?.benchmarkRate ?? null),
        deltaBps: hideOutdated ? null : deltaBps,
        effectiveDate: primary?.effectiveDate ?? null,
        daysSinceRbi,
        rowStatus,
        sourceUrl: primary?.sourceUrl ?? bank.ratesPageUrl,
      };
    }),
  );

  rows.sort((a, b) => {
    const oa = STATUS_ORDER[a.rowStatus.status] ?? 9;
    const ob = STATUS_ORDER[b.rowStatus.status] ?? 9;
    if (oa !== ob) return oa - ob;
    return a.institutionName.localeCompare(b.institutionName);
  });

  const passedCount = rows.filter((r) => r.rowStatus.status === 'RATE_CHANGED').length;

  c.header('Cache-Control', 'public, max-age=180, stale-while-revalidate=300');
  return c.json({
    rbiEvent: latestRbi ?? null,
    passedCount,
    totalBanks: rows.length,
    rows,
  });
});

publicRoutes.get('/banks/:slug', async (c) => {
  const slug = c.req.param('slug');
  const db = getDbOrNull(c.env);
  if (!db) return c.json({ error: 'Service temporarily unavailable' }, 503);

  const [inst] = await db.select().from(institutions).where(eq(institutions.slug, slug)).limit(1);
  if (!inst) return c.json({ error: 'Bank not found' }, 404);

  const [lending, deposits, history] = await Promise.all([
    db
      .select()
      .from(lendingRates)
      .where(and(eq(lendingRates.institutionId, inst.id), ne(lendingRates.verificationStatus, 'rejected')))
      .orderBy(desc(lendingRates.effectiveDate)),
    db
      .select()
      .from(depositRates)
      .where(and(eq(depositRates.institutionId, inst.id), ne(depositRates.verificationStatus, 'rejected')))
      .orderBy(depositRates.tenureMinDays),
    db
      .select()
      .from(rateHistory)
      .where(eq(rateHistory.institutionId, inst.id))
      .orderBy(desc(rateHistory.effectiveDate))
      .limit(20),
  ]);

  const primaryLending = lending.find((r) => r.isRepoLinked) ?? lending[0];
  const [lendingStatus, depositStatus] = await Promise.all([
    getScopeDataStatus(db, {
      institutionSlug: inst.slug,
      productCategories: LENDING_PRODUCT_CATEGORIES,
      hasRateRecords: lending.length > 0,
      latestRecordDate: primaryLending?.announcementDate ?? null,
      previousRate: primaryLending?.previousRate ?? null,
      revisedRate: primaryLending?.benchmarkRate ?? null,
      effectiveDate: primaryLending?.effectiveDate ?? null,
      validityDate: primaryLending?.validityDate ?? null,
      isRepoLinked: primaryLending?.isRepoLinked ?? false,
      benchmarkLinkedRepoRate:
        primaryLending?.benchmarkLinkedRepoRate !== null &&
        primaryLending?.benchmarkLinkedRepoRate !== undefined
          ? Number(primaryLending.benchmarkLinkedRepoRate)
          : null,
      sourceTypeFilter: 'official_bank',
    }),
    getScopeDataStatus(db, {
      institutionSlug: inst.slug,
      productCategories: DEPOSIT_PRODUCT_CATEGORIES,
      hasRateRecords: deposits.length > 0,
      latestRecordDate: deposits[0]?.announcementDate ?? null,
      previousRate: deposits[0]?.previousRate ?? null,
      revisedRate: deposits[0]?.generalRate ?? null,
      effectiveDate: deposits[0]?.effectiveDate ?? null,
      validityDate: deposits[0]?.validityDate ?? null,
      sourceTypeFilter: 'official_bank',
    }),
  ]);

  c.header('Cache-Control', 'public, max-age=180, stale-while-revalidate=300');
  return c.json({
    institution: inst,
    lendingStatus,
    depositStatus,
    lendingRates: lending,
    depositRates: deposits,
    history,
  });
});

publicRoutes.post('/feedback', async (c) => {
  const db = getDbOrNull(c.env);
  if (!db) return c.json({ ok: true });
  const body = (await c.req.json().catch(() => null)) as { context?: unknown; helpful?: unknown } | null;
  if (!body || typeof body.context !== 'string' || typeof body.helpful !== 'boolean') {
    return c.json({ error: 'Invalid feedback payload' }, 400);
  }
  await db.insert(feedbackEvents).values({
    context: body.context.slice(0, 64),
    helpful: body.helpful,
  });
  return c.json({ ok: true }, 201);
});
