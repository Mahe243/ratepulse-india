import { desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { createDb } from '../../db';
import {
  announcements,
  auditLogs,
  borrowerReports,
  depositRates,
  institutions,
  lendingRates,
  rateHistory,
  rbiPolicyEvents,
  sourceChecks,
} from '../../db/schema';
import { rateDeltaToBps } from '../../domain/finance';
import { BENCHMARK_TYPES, DEPOSIT_CATEGORIES, LOAN_CATEGORIES, PAYOUT_TYPES } from '../../domain/types';
import { adminModerationSchema } from '../../domain/validation/schemas';
import { runBankPageMonitor } from '../ingestion/bankMonitor';
import { runBseAnnouncementMonitor } from '../ingestion/bseMonitor';
import { runIngestionPipeline } from '../ingestion/pipeline';
import { requireAdminAuth } from '../middleware/security';
import { evaluateMonitoringAlerts } from '../services/alerts';
import { getAdminAnalytics } from '../services/analytics';
import type { WorkerEnv } from '../types';

export const adminRoutes = new Hono<{ Bindings: WorkerEnv }>();

adminRoutes.use('*', requireAdminAuth);

adminRoutes.get('/analytics', async (c) => {
  if (!c.env.DATABASE_URL) return c.json({ error: 'DATABASE_URL not configured' }, 503);
  const db = createDb(c.env.DATABASE_URL);
  const analytics = await getAdminAnalytics(db);
  return c.json(analytics);
});

const manualRbiEventSchema = z.object({
  repoRate: z.number().min(0).max(25),
  previousRepoRate: z.number().min(0).max(25).optional(),
  sdfRate: z.number().min(0).max(25),
  msfRate: z.number().min(0).max(25),
  bankRate: z.number().min(0).max(25),
  mpcStance: z.string().min(2).max(100),
  announcementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  title: z.string().min(5).max(240),
  summary: z.string().min(10).max(1000),
  sourceUrl: z.string().url().refine((u) => u.startsWith('https://www.rbi.org.in/')),
});

const manualLendingRateSchema = z.object({
  institutionSlug: z.string().min(2),
  loanCategory: z.enum(LOAN_CATEGORIES),
  benchmarkType: z.enum(BENCHMARK_TYPES),
  benchmarkRate: z.number().min(0).max(30),
  previousRate: z.number().min(0).max(30).optional(),
  spreadMin: z.number().min(-5).max(20).nullable().optional(),
  spreadMax: z.number().min(-5).max(25).nullable().optional(),
  effectiveRateMin: z.number().min(0.01).max(40).nullable().optional(),
  effectiveRateMax: z.number().min(0.01).max(45).nullable().optional(),
  announcementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sourceUrl: z.string().url().refine((u) => u.startsWith('https://')),
  sourceEvidence: z.string().min(10).max(1000),
  verificationMethod: z.string().min(3).max(80).default('official_bank_rate_card'),
  verifiedBy: z.string().min(2).max(80).default('admin_reviewer'),
  notes: z.string().max(500).optional(),
});

const manualDepositRateSchema = z.object({
  institutionSlug: z.string().min(2),
  depositCategory: z.enum(DEPOSIT_CATEGORIES),
  tenureLabel: z.string().min(2).max(120),
  tenureMinDays: z.number().int().min(1).max(36500),
  tenureMaxDays: z.number().int().min(1).max(36500),
  generalRate: z.number().min(0.01).max(20),
  seniorRate: z.number().min(0.01).max(20).nullable().optional(),
  previousGeneralRate: z.number().min(0.01).max(20).optional(),
  isCallable: z.boolean().default(true),
  payoutType: z.enum(PAYOUT_TYPES).default('cumulative'),
  minDepositInr: z.number().min(0).optional(),
  announcementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sourceUrl: z.string().url().refine((u) => u.startsWith('https://')),
  verificationMethod: z.string().min(3).max(80).default('official_bank_rate_card'),
  verifiedBy: z.string().min(2).max(80).default('admin_reviewer'),
  notes: z.string().max(500).optional(),
});

adminRoutes.get('/queue', async (c) => {
  if (!c.env.DATABASE_URL) return c.json({ error: 'DATABASE_URL not configured' }, 503);
  const db = createDb(c.env.DATABASE_URL);

  const [pendingAnnouncements, pendingReports, alerts, recentChecks] = await Promise.all([
    db
      .select({
        id: announcements.id,
        title: announcements.title,
        category: announcements.category,
        productCategory: announcements.productCategory,
        previousRate: announcements.previousRate,
        revisedRate: announcements.revisedRate,
        announcementDate: announcements.announcementDate,
        effectiveDate: announcements.effectiveDate,
        verificationStatus: announcements.verificationStatus,
        summary: announcements.summary,
        canonicalUrl: announcements.canonicalUrl,
        institutionName: institutions.name,
      })
      .from(announcements)
      .leftJoin(institutions, eq(announcements.institutionId, institutions.id))
      .where(inArray(announcements.verificationStatus, ['awaiting_verification', 'reported_by_media']))
      .orderBy(desc(announcements.createdAt))
      .limit(40),
    db
      .select({
        id: borrowerReports.id,
        reportType: borrowerReports.reportType,
        productCategory: borrowerReports.productCategory,
        benchmarkType: borrowerReports.benchmarkType,
        previousRate: borrowerReports.previousRate,
        revisedRate: borrowerReports.revisedRate,
        effectiveDate: borrowerReports.effectiveDate,
        supportingUrl: borrowerReports.supportingUrl,
        notes: borrowerReports.notes,
        status: borrowerReports.status,
        createdAt: borrowerReports.createdAt,
        institutionName: institutions.name,
      })
      .from(borrowerReports)
      .innerJoin(institutions, eq(borrowerReports.institutionId, institutions.id))
      .where(inArray(borrowerReports.status, ['borrower_reported', 'awaiting_verification']))
      .orderBy(desc(borrowerReports.createdAt))
      .limit(30),
    evaluateMonitoringAlerts(db),
    db.select().from(sourceChecks).orderBy(desc(sourceChecks.checkedAt)).limit(20),
  ]);

  return c.json({ pendingAnnouncements, pendingReports, alerts, recentChecks });
});

adminRoutes.post('/ingest', async (c) => {
  if (!c.env.DATABASE_URL) {
    return c.json({ error: 'DATABASE_URL not configured' }, 503);
  }
  const db = createDb(c.env.DATABASE_URL);
  const [rssSummary, bankSummary, bseSummary] = await Promise.all([
    runIngestionPipeline(db),
    runBankPageMonitor(db, undefined, { force: true }),
    runBseAnnouncementMonitor(db),
  ]);

  await db.insert(auditLogs).values({
    actor: 'admin',
    action: 'manual_ingestion_run',
    targetTable: 'source_checks',
    reason: `RSS: ${rssSummary.totalIngested}, Banks: ${bankSummary.succeeded}/${bankSummary.checked}, BSE queued: ${bseSummary.queued}.`,
  });

  return c.json({ ok: true, rssSummary, bankSummary, bseSummary });
});

adminRoutes.post('/rbi-events', async (c) => {
  if (!c.env.DATABASE_URL) return c.json({ error: 'DATABASE_URL not configured' }, 503);
  const parsed = manualRbiEventSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'Invalid RBI policy payload', details: parsed.error.flatten() }, 400);
  }

  const db = createDb(c.env.DATABASE_URL);
  const d = parsed.data;
  const repoDeltaBps =
    d.previousRepoRate !== undefined ? rateDeltaToBps(d.previousRepoRate, d.repoRate) : 0;

  const existing = await db
    .select()
    .from(rbiPolicyEvents)
    .where(eq(rbiPolicyEvents.announcementDate, d.announcementDate))
    .limit(1);

  if (existing[0]) {
    return c.json({ error: 'RBI policy event for this announcement date already exists.' }, 409);
  }

  const [created] = await db
    .insert(rbiPolicyEvents)
    .values({
      repoRate: d.repoRate.toFixed(3),
      sdfRate: d.sdfRate.toFixed(3),
      msfRate: d.msfRate.toFixed(3),
      bankRate: d.bankRate.toFixed(3),
      mpcStance: d.mpcStance,
      repoDeltaBps,
      announcementDate: d.announcementDate,
      effectiveDate: d.effectiveDate,
      title: d.title,
      summary: d.summary,
      sourceUrl: d.sourceUrl,
      verificationStatus: 'officially_verified',
      isReferenceFixture: false,
    })
    .returning();

  const [rbiInst] = await db.select().from(institutions).where(eq(institutions.slug, 'rbi')).limit(1);
  if (rbiInst && created) {
    await db.insert(rateHistory).values({
      institutionId: rbiInst.id,
      rateKind: 'benchmark',
      label: 'RBI Policy Repo Rate',
      previousRate: d.previousRepoRate !== undefined ? d.previousRepoRate.toFixed(3) : null,
      revisedRate: d.repoRate.toFixed(3),
      deltaBps: repoDeltaBps,
      effectiveDate: d.effectiveDate,
      verificationStatus: 'officially_verified',
      sourceUrl: d.sourceUrl,
    });
  }

  await db.insert(auditLogs).values({
    actor: 'admin',
    action: 'manual_rbi_event_created',
    targetTable: 'rbi_policy_events',
    targetId: created?.id,
    reason: d.title,
  });

  return c.json({ ok: true, event: created }, 201);
});

adminRoutes.post('/rates/lending', async (c) => {
  if (!c.env.DATABASE_URL) return c.json({ error: 'DATABASE_URL not configured' }, 503);
  const parsed = manualLendingRateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'Invalid lending rate payload', details: parsed.error.flatten() }, 400);
  }

  const db = createDb(c.env.DATABASE_URL);
  const d = parsed.data;
  const [inst] = await db
    .select()
    .from(institutions)
    .where(eq(institutions.slug, d.institutionSlug))
    .limit(1);
  if (!inst) return c.json({ error: 'Institution not found' }, 404);

  const now = new Date();
  const [created] = await db
    .insert(lendingRates)
    .values({
      institutionId: inst.id,
      loanCategory: d.loanCategory,
      benchmarkType: d.benchmarkType,
      benchmarkRate: d.benchmarkRate.toFixed(3),
      spreadMin: d.spreadMin !== undefined && d.spreadMin !== null ? d.spreadMin.toFixed(3) : null,
      spreadMax: d.spreadMax !== undefined && d.spreadMax !== null ? d.spreadMax.toFixed(3) : null,
      effectiveRateMin:
        d.effectiveRateMin !== undefined && d.effectiveRateMin !== null
          ? d.effectiveRateMin.toFixed(3)
          : null,
      effectiveRateMax:
        d.effectiveRateMax !== undefined && d.effectiveRateMax !== null
          ? d.effectiveRateMax.toFixed(3)
          : null,
      announcementDate: d.announcementDate,
      effectiveDate: d.effectiveDate,
      verificationStatus: 'officially_verified',
      verificationMethod: d.verificationMethod,
      verifiedBy: d.verifiedBy,
      sourceUrl: d.sourceUrl,
      sourceEvidence: d.sourceEvidence,
      lastCheckedAt: now,
      notes: d.notes ?? null,
      isReferenceFixture: false,
    })
    .returning();

  await db.insert(rateHistory).values({
    institutionId: inst.id,
    rateKind: 'lending',
    label: `${inst.shortName} ${d.loanCategory} (${d.benchmarkType})`,
    previousRate: d.previousRate !== undefined ? d.previousRate.toFixed(3) : null,
    revisedRate: (d.effectiveRateMin ?? d.benchmarkRate).toFixed(3),
    deltaBps:
      d.previousRate !== undefined
        ? rateDeltaToBps(d.previousRate, d.effectiveRateMin ?? d.benchmarkRate)
        : null,
    effectiveDate: d.effectiveDate,
    verificationStatus: 'officially_verified',
    sourceUrl: d.sourceUrl,
  });

  await db.insert(sourceChecks).values({
    institutionId: inst.id,
    productCategory: d.loanCategory,
    sourceName: `${inst.shortName} Official Rate Card`,
    sourceUrl: d.sourceUrl,
    sourceType: 'official_bank',
    status: 'success',
    itemsFound: 1,
    itemsIngested: 1,
  });

  return c.json({ ok: true, rate: created }, 201);
});

adminRoutes.post('/rates/deposits', async (c) => {
  if (!c.env.DATABASE_URL) return c.json({ error: 'DATABASE_URL not configured' }, 503);
  const parsed = manualDepositRateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'Invalid deposit rate payload', details: parsed.error.flatten() }, 400);
  }

  const db = createDb(c.env.DATABASE_URL);
  const d = parsed.data;
  const [inst] = await db
    .select()
    .from(institutions)
    .where(eq(institutions.slug, d.institutionSlug))
    .limit(1);
  if (!inst) return c.json({ error: 'Institution not found' }, 404);

  const now = new Date();
  const [created] = await db
    .insert(depositRates)
    .values({
      institutionId: inst.id,
      depositCategory: d.depositCategory,
      tenureLabel: d.tenureLabel,
      tenureMinDays: d.tenureMinDays,
      tenureMaxDays: d.tenureMaxDays,
      generalRate: d.generalRate.toFixed(3),
      seniorRate: d.seniorRate !== undefined && d.seniorRate !== null ? d.seniorRate.toFixed(3) : null,
      isCallable: d.isCallable,
      payoutType: d.payoutType,
      minDepositInr: d.minDepositInr !== undefined ? d.minDepositInr.toFixed(2) : null,
      announcementDate: d.announcementDate,
      effectiveDate: d.effectiveDate,
      verificationStatus: 'officially_verified',
      verificationMethod: d.verificationMethod,
      verifiedBy: d.verifiedBy,
      sourceUrl: d.sourceUrl,
      lastCheckedAt: now,
      notes: d.notes ?? null,
      isReferenceFixture: false,
    })
    .returning();

  await db.insert(rateHistory).values({
    institutionId: inst.id,
    rateKind: 'deposit',
    label: `${inst.shortName} ${d.depositCategory} (${d.tenureLabel})`,
    previousRate: d.previousGeneralRate !== undefined ? d.previousGeneralRate.toFixed(3) : null,
    revisedRate: d.generalRate.toFixed(3),
    deltaBps:
      d.previousGeneralRate !== undefined ? rateDeltaToBps(d.previousGeneralRate, d.generalRate) : null,
    effectiveDate: d.effectiveDate,
    verificationStatus: 'officially_verified',
    sourceUrl: d.sourceUrl,
  });

  await db.insert(sourceChecks).values({
    institutionId: inst.id,
    productCategory: d.depositCategory,
    sourceName: `${inst.shortName} Official Deposit Rate Card`,
    sourceUrl: d.sourceUrl,
    sourceType: 'official_bank',
    status: 'success',
    itemsFound: 1,
    itemsIngested: 1,
  });

  return c.json({ ok: true, rate: created }, 201);
});

adminRoutes.post('/announcements/:id/moderate', async (c) => {
  if (!c.env.DATABASE_URL) {
    return c.json({ error: 'DATABASE_URL not configured' }, 503);
  }
  const id = c.req.param('id');
  const parsed = adminModerationSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'Invalid moderation payload', details: parsed.error.flatten() }, 400);
  }

  const statusMap = {
    verify: 'officially_verified',
    mark_media: 'reported_by_media',
    reject: 'rejected',
  } as const;

  const newStatus = statusMap[parsed.data.action];
  const db = createDb(c.env.DATABASE_URL);

  const [updated] = await db
    .update(announcements)
    .set({ verificationStatus: newStatus, updatedAt: new Date() })
    .where(eq(announcements.id, id))
    .returning({ id: announcements.id, verificationStatus: announcements.verificationStatus });

  if (!updated) {
    return c.json({ error: 'Announcement not found' }, 404);
  }

  await db.insert(auditLogs).values({
    actor: 'admin',
    action: `announcement_${parsed.data.action}`,
    targetTable: 'announcements',
    targetId: id,
    reason: parsed.data.reason,
  });

  return c.json({ ok: true, announcement: updated });
});

adminRoutes.post('/reports/:id/moderate', async (c) => {
  if (!c.env.DATABASE_URL) {
    return c.json({ error: 'DATABASE_URL not configured' }, 503);
  }
  const id = c.req.param('id');
  const parsed = adminModerationSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'Invalid moderation payload', details: parsed.error.flatten() }, 400);
  }

  const newStatus =
    parsed.data.action === 'verify'
      ? 'officially_verified'
      : parsed.data.action === 'mark_media'
        ? 'awaiting_verification'
        : 'rejected';

  const db = createDb(c.env.DATABASE_URL);
  const [updated] = await db
    .update(borrowerReports)
    .set({ status: newStatus, updatedAt: new Date() })
    .where(eq(borrowerReports.id, id))
    .returning({ id: borrowerReports.id, status: borrowerReports.status });

  if (!updated) {
    return c.json({ error: 'Borrower report not found' }, 404);
  }

  await db.insert(auditLogs).values({
    actor: 'admin',
    action: `report_${parsed.data.action}`,
    targetTable: 'borrower_reports',
    targetId: id,
    reason: parsed.data.reason,
  });

  return c.json({ ok: true, report: updated });
});
