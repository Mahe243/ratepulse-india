import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../../db';
import {
  announcementSources,
  announcements,
  auditLogs,
  bankSourceMonitors,
  institutions,
  rbiPolicyEvents,
  sourceChecks,
  sourceSnapshots,
} from '../../db/schema';
import { computeContentHash, slugifyAnnouncement } from './dedup';

export interface BankSourceTarget {
  institutionSlug: string;
  productCategory: 'home_loan' | 'fixed_deposit';
  sourceType: 'rate_card' | 'circular_pdf' | 'exchange_filing';
  sourceName: string;
  sourceUrl: string;
}

export const BANK_SOURCE_TARGETS: BankSourceTarget[] = [
  {
    institutionSlug: 'bank-of-baroda',
    productCategory: 'home_loan',
    sourceType: 'rate_card',
    sourceName: 'Bank of Baroda Retail Loans',
    sourceUrl: 'https://bankofbaroda.bank.in/interest-rate-and-service-charges/retail-loans-interest-rates',
  },
  {
    institutionSlug: 'bank-of-baroda',
    productCategory: 'fixed_deposit',
    sourceType: 'rate_card',
    sourceName: 'Bank of Baroda Term Deposits',
    sourceUrl: 'https://bankofbaroda.bank.in/interest-rate-and-service-charges/deposits-interest-rates/fixed-deposits-callable-and-non-callable-upto-ten-crores',
  },
  {
    institutionSlug: 'sbi',
    productCategory: 'home_loan',
    sourceType: 'rate_card',
    sourceName: 'SBI EBLR & RLLR',
    sourceUrl: 'https://sbi.bank.in/web/interest-rates/external-benchmark-based-lending-rate',
  },
  {
    institutionSlug: 'sbi',
    productCategory: 'fixed_deposit',
    sourceType: 'rate_card',
    sourceName: 'SBI Retail Term Deposits',
    sourceUrl: 'https://sbi.bank.in/web/interest-rates/deposit-rates/retail-domestic-term-deposits',
  },
  {
    institutionSlug: 'punjab-national-bank',
    productCategory: 'home_loan',
    sourceType: 'rate_card',
    sourceName: 'PNB RLLR & MCLR',
    sourceUrl: 'https://pnb.bank.in/interst-rate-on-advances-linked-to-mclr.html',
  },
  {
    institutionSlug: 'hdfc-bank',
    productCategory: 'home_loan',
    sourceType: 'rate_card',
    sourceName: 'HDFC Bank Home Loans',
    sourceUrl: 'https://homeloans.hdfc.bank.in/housing-loans/home-loans',
  },
  {
    institutionSlug: 'hdfc-bank',
    productCategory: 'fixed_deposit',
    sourceType: 'rate_card',
    sourceName: 'HDFC Bank Interest Rates',
    sourceUrl: 'https://www.hdfc.bank.in/interest-rates',
  },
  {
    institutionSlug: 'canara-bank',
    productCategory: 'home_loan',
    sourceType: 'rate_card',
    sourceName: 'Canara Bank Loans Interest Rates',
    sourceUrl: 'https://www.canarabank.bank.in/pages/loans-interest-rates',
  },
  {
    institutionSlug: 'canara-bank',
    productCategory: 'fixed_deposit',
    sourceType: 'rate_card',
    sourceName: 'Canara Bank Term Deposits',
    sourceUrl: 'https://www.canarabank.bank.in/term-deposits-rate-of-interest-p.a.',
  },
  {
    institutionSlug: 'icici-bank',
    productCategory: 'home_loan',
    sourceType: 'rate_card',
    sourceName: 'ICICI Bank Home Loan Rates',
    sourceUrl: 'https://www.icici.bank.in/personal-banking/loans/home-loan/interest-rates',
  },
];

function normalizeHtmlForHash(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50000);
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function fetchSourceWithPolicy(
  url: string,
  fetcher: typeof fetch,
): Promise<{ ok: boolean; status: number; contentType: string; body: string; error?: string }> {
  let lastError = 'Unknown error';
  let lastStatus = 0;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetcher(url, {
        headers: {
          'User-Agent':
            'RatePulseIndiaBot/1.0 (+https://ratepulse-india.ratepulse-india.workers.dev; primary-rate-monitor)',
          Accept: 'text/html,application/xhtml+xml,application/pdf,*/*',
        },
        signal: AbortSignal.timeout(7000),
      });

      lastStatus = res.status;
      // Never retry explicit bot blocks or rate limits (403 / 429)
      if (res.status === 403 || res.status === 429) {
        return {
          ok: false,
          status: res.status,
          contentType: res.headers.get('content-type') ?? '',
          body: '',
          error: `HTTP ${res.status} (${res.status === 403 ? 'Access blocked' : 'Rate limited'})`,
        };
      }

      if (res.status === 404) {
        return {
          ok: false,
          status: 404,
          contentType: '',
          body: '',
          error: 'HTTP 404 Not Found',
        };
      }

      if (!res.ok) {
        lastError = `HTTP ${res.status} ${res.statusText}`;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
          continue;
        }
        return { ok: false, status: res.status, contentType: '', body: '', error: lastError };
      }

      const body = await res.text();
      if (!body || body.trim().length === 0) {
        return {
          ok: false,
          status: res.status,
          contentType: res.headers.get('content-type') ?? '',
          body: '',
          error: 'Empty page response',
        };
      }

      return {
        ok: true,
        status: res.status,
        contentType: res.headers.get('content-type') ?? 'text/html',
        body,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network/TLS/Timeout error';
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
      }
    }
  }

  return { ok: false, status: lastStatus, contentType: '', body: '', error: lastError };
}

export interface BankMonitorSummary {
  checked: number;
  succeeded: number;
  failed: number;
  changesDetected: number;
  skippedDuplicateRun: boolean;
  skippedRateLimitedHosts: number;
}

/**
 * Monitors bank primary rate pages with:
 * - Idempotent run lock (10 min window)
 * - Per-host rate limit (max 1 request per host per minute unless bypassed in tests)
 * - No retries on 403/429; up to 2 retries on transient errors
 * - Real per-row lastAttemptedAt / lastSuccessfulAt / lastError / source_snapshots
 * - Never auto-verifies detected changes
 */
export async function runBankPageMonitor(
  db: Database,
  targets: BankSourceTarget[] = BANK_SOURCE_TARGETS,
  opts: { force?: boolean; fetcher?: typeof fetch; enforceHostLimit?: boolean } = {},
): Promise<BankMonitorSummary> {
  const fetcher = opts.fetcher ?? fetch;
  const enforceHostLimit = opts.enforceHostLimit ?? true;

  if (!opts.force) {
    const [lastRun] = await db
      .select({ createdAt: auditLogs.createdAt })
      .from(auditLogs)
      .where(eq(auditLogs.action, 'bank_monitor_run'))
      .orderBy(desc(auditLogs.createdAt))
      .limit(1);

    if (lastRun && Date.now() - lastRun.createdAt.getTime() < 10 * 60 * 1000) {
      return {
        checked: 0,
        succeeded: 0,
        failed: 0,
        changesDetected: 0,
        skippedDuplicateRun: true,
        skippedRateLimitedHosts: 0,
      };
    }
  }

  const allInsts = await db.select().from(institutions);
  const instBySlug = new Map(allInsts.map((i) => [i.slug, i]));
  const [latestRbi] = await db
    .select({ id: rbiPolicyEvents.id })
    .from(rbiPolicyEvents)
    .orderBy(desc(rbiPolicyEvents.announcementDate))
    .limit(1);

  const hostLastFetched = new Map<string, number>();
  let checked = 0;
  let succeeded = 0;
  let failed = 0;
  let changesDetected = 0;
  let skippedRateLimitedHosts = 0;

  for (const target of targets) {
    const inst = instBySlug.get(target.institutionSlug);
    if (!inst) continue;

    let hostname = '';
    try {
      hostname = new URL(target.sourceUrl).hostname.toLowerCase();
    } catch {
      continue;
    }

    // Respect max 1 request per host per minute
    const prevHostHit = hostLastFetched.get(hostname);
    if (enforceHostLimit && prevHostHit && Date.now() - prevHostHit < 60_000) {
      skippedRateLimitedHosts++;
      continue;
    }
    hostLastFetched.set(hostname, Date.now());

    checked++;
    const attemptAt = new Date();
    const fetchResult = await fetchSourceWithPolicy(target.sourceUrl, fetcher);

    if (!fetchResult.ok) {
      failed++;
      const errMsg = fetchResult.error ?? 'Retrieval failed';

      await db.insert(sourceSnapshots).values({
        institutionId: inst.id,
        productCategory: target.productCategory,
        sourceType: target.sourceType,
        sourceUrl: target.sourceUrl,
        retrievedAt: attemptAt,
        retrievalStatus: 'failed',
        httpStatus: fetchResult.status || null,
        errorMessage: errMsg.slice(0, 400),
      });

      await db.insert(sourceChecks).values({
        institutionId: inst.id,
        productCategory: target.productCategory,
        rbiEventId: latestRbi?.id ?? null,
        sourceName: target.sourceName,
        sourceUrl: target.sourceUrl,
        sourceType: 'official_bank',
        status: 'failed',
        itemsFound: 0,
        itemsIngested: 0,
        errorMessage: errMsg.slice(0, 400),
      });

      await db
        .insert(bankSourceMonitors)
        .values({
          institutionId: inst.id,
          productCategory: target.productCategory,
          sourceType: target.sourceType,
          sourceName: target.sourceName,
          sourceUrl: target.sourceUrl,
          lastAttemptedAt: attemptAt,
          lastError: errMsg.slice(0, 400),
        })
        .onConflictDoUpdate({
          target: [
            bankSourceMonitors.institutionId,
            bankSourceMonitors.productCategory,
            bankSourceMonitors.sourceUrl,
          ],
          set: {
            lastAttemptedAt: attemptAt,
            lastError: errMsg.slice(0, 400),
            updatedAt: attemptAt,
          },
        });

      continue;
    }

    const normalized = normalizeHtmlForHash(fetchResult.body);
    const pageHash = await sha256Hex(normalized);
    const successAt = new Date();

    const [prevCheck] = await db
      .select({ contentHash: sourceChecks.contentHash })
      .from(sourceChecks)
      .where(
        and(
          eq(sourceChecks.institutionId, inst.id),
          eq(sourceChecks.productCategory, target.productCategory),
          eq(sourceChecks.status, 'success'),
        ),
      )
      .orderBy(desc(sourceChecks.checkedAt))
      .limit(1);

    const changed = Boolean(prevCheck?.contentHash && prevCheck.contentHash !== pageHash);

    const [snap] = await db
      .insert(sourceSnapshots)
      .values({
        institutionId: inst.id,
        productCategory: target.productCategory,
        sourceType: target.sourceType,
        sourceUrl: target.sourceUrl,
        retrievedAt: successAt,
        retrievalStatus: 'success',
        httpStatus: fetchResult.status,
        contentType: fetchResult.contentType,
        contentExcerpt: normalized.slice(0, 4000),
        contentHash: pageHash,
      })
      .returning({ id: sourceSnapshots.id });

    await db.insert(sourceChecks).values({
      institutionId: inst.id,
      productCategory: target.productCategory,
      rbiEventId: latestRbi?.id ?? null,
      sourceName: target.sourceName,
      sourceUrl: target.sourceUrl,
      sourceType: 'official_bank',
      status: 'success',
      itemsFound: 1,
      itemsIngested: changed ? 1 : 0,
      contentHash: pageHash,
    });

    await db
      .insert(bankSourceMonitors)
      .values({
        institutionId: inst.id,
        productCategory: target.productCategory,
        sourceType: target.sourceType,
        sourceName: target.sourceName,
        sourceUrl: target.sourceUrl,
        lastAttemptedAt: attemptAt,
        lastSuccessfulAt: successAt,
        lastError: null,
        lastContentHash: pageHash,
        latestSnapshotId: snap?.id ?? null,
      })
      .onConflictDoUpdate({
        target: [
          bankSourceMonitors.institutionId,
          bankSourceMonitors.productCategory,
          bankSourceMonitors.sourceUrl,
        ],
        set: {
          lastAttemptedAt: attemptAt,
          lastSuccessfulAt: successAt,
          lastError: null,
          lastContentHash: pageHash,
          latestSnapshotId: snap?.id ?? null,
          updatedAt: successAt,
        },
      });

    if (changed) {
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const title = `${inst.name}: ${target.sourceName} page updated (${today})`;
      const contentHash = await computeContentHash(title, target.sourceUrl, inst.id);
      const existingAnn = await db
        .select({ id: announcements.id })
        .from(announcements)
        .where(eq(announcements.contentHash, contentHash))
        .limit(1);

      if (existingAnn.length === 0) {
        const [createdAnn] = await db
          .insert(announcements)
          .values({
            institutionId: inst.id,
            slug: slugifyAnnouncement(title, contentHash),
            title,
            category: target.productCategory === 'fixed_deposit' ? 'deposit_rate' : 'lending_rate',
            productCategory: target.productCategory,
            announcementDate: today,
            publicationDate: today,
            effectiveDate: null,
            verificationStatus: 'awaiting_verification',
            summary: `Detected content change (hash ${pageHash.slice(0, 12)}) on ${target.sourceName}. Queued for human review.`,
            customerImplication: 'Awaiting primary-source verification of rate details.',
            canonicalUrl: target.sourceUrl,
            contentHash,
            isReferenceFixture: false,
          })
          .returning({ id: announcements.id });

        if (createdAnn) {
          await db.insert(announcementSources).values({
            announcementId: createdAnn.id,
            sourceUrl: target.sourceUrl,
            publisher: inst.name,
            sourceType: 'official_bank',
          });
        }
        changesDetected++;
      }
    }

    succeeded++;
  }

  await db.insert(auditLogs).values({
    actor: 'cron_worker',
    action: 'bank_monitor_run',
    targetTable: 'source_checks',
    reason: `Checked ${checked} bank sources (${succeeded} ok, ${failed} failed, ${changesDetected} changes queued, ${skippedRateLimitedHosts} host-rate-limited).`,
  });

  return {
    checked,
    succeeded,
    failed,
    changesDetected,
    skippedDuplicateRun: false,
    skippedRateLimitedHosts,
  };
}
