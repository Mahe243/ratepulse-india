import { eq } from 'drizzle-orm';
import type { Database } from '../../db';
import {
  announcementSources,
  announcements,
  institutionAliases,
  institutions,
  rateHistory,
  rbiPolicyEvents,
  sourceChecks,
} from '../../db/schema';
import { computeContentHash, slugifyAnnouncement } from './dedup';
import { extractRateEvent, type InstitutionAliasRecord, type SourceTrustType } from './extractor';
import { canonicalizeUrl, normalizeDateToISO, parseRssOrAtom } from './parser';
import { parseRbiNotificationHtml } from './rbiParser';

export interface MonitoredSource {
  name: string;
  url: string;
  publisher: string;
  sourceType: SourceTrustType;
  institutionSlug?: string;
}

export const DEFAULT_MONITORED_SOURCES: MonitoredSource[] = [
  {
    name: 'RBI Press Releases RSS',
    url: 'https://www.rbi.org.in/pressreleases_rss.xml',
    publisher: 'Reserve Bank of India',
    sourceType: 'official_rbi',
    institutionSlug: 'rbi',
  },
  {
    name: 'RBI Notifications RSS',
    url: 'https://www.rbi.org.in/notifications_rss.xml',
    publisher: 'Reserve Bank of India',
    sourceType: 'official_rbi',
    institutionSlug: 'rbi',
  },
  {
    name: 'Economic Times Banking & Finance RSS',
    url: 'https://economictimes.indiatimes.com/industry/banking/finance/rssfeeds/13358259.cms',
    publisher: 'The Economic Times',
    sourceType: 'financial_news',
  },
  {
    name: 'Mint Money RSS',
    url: 'https://www.livemint.com/rss/money',
    publisher: 'Mint',
    sourceType: 'financial_news',
  },
];

async function fetchWithRetry(url: string, retries = 1): Promise<string> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'RatePulseIndiaBot/1.0 (+https://ratepulse.in; public-rss-monitor)',
          Accept: 'application/rss+xml, application/xml, text/xml, text/html, */*',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

export interface IngestionRunSummary {
  sourcesChecked: number;
  totalItemsFound: number;
  totalIngested: number;
  rbiEventsUpserted: number;
  needsReviewCount: number;
  errors: Array<{ source: string; error: string }>;
}

async function upsertRbiPolicyFromParsed(
  db: Database,
  rbiInstId: string | null,
  sourceUrl: string,
  title: string,
  parsed: ReturnType<typeof parseRbiNotificationHtml>,
): Promise<string | null> {
  if (!parsed.announcementDate || !parsed.effectiveDate) return null;

  const existing = await db
    .select()
    .from(rbiPolicyEvents)
    .where(eq(rbiPolicyEvents.announcementDate, parsed.announcementDate))
    .limit(1);

  if (existing[0]) {
    const patch: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (parsed.repoRate !== null) patch.repoRate = parsed.repoRate.toFixed(3);
    if (parsed.sdfRate !== null) patch.sdfRate = parsed.sdfRate.toFixed(3);
    if (parsed.msfRate !== null) patch.msfRate = parsed.msfRate.toFixed(3);
    if (parsed.bankRate !== null) patch.bankRate = parsed.bankRate.toFixed(3);
    if (parsed.repoDeltaBps !== null) patch.repoDeltaBps = parsed.repoDeltaBps;
    if (parsed.mpcStance) patch.mpcStance = parsed.mpcStance;
    if (parsed.cleanSummary) patch.summary = parsed.cleanSummary;

    await db.update(rbiPolicyEvents).set(patch).where(eq(rbiPolicyEvents.id, existing[0].id));
    return existing[0].id;
  }

  // Only insert a fresh RBI policy event when we have the core Repo rate
  if (parsed.repoRate === null) return null;

  const [created] = await db
    .insert(rbiPolicyEvents)
    .values({
      repoRate: parsed.repoRate.toFixed(3),
      sdfRate: (parsed.sdfRate ?? Math.max(0, parsed.repoRate - 0.25)).toFixed(3),
      msfRate: (parsed.msfRate ?? parsed.repoRate + 0.25).toFixed(3),
      bankRate: (parsed.bankRate ?? parsed.msfRate ?? parsed.repoRate + 0.25).toFixed(3),
      mpcStance: parsed.mpcStance ?? 'Not stated in circular',
      repoDeltaBps: parsed.repoDeltaBps ?? 0,
      announcementDate: parsed.announcementDate,
      effectiveDate: parsed.effectiveDate,
      title,
      summary: parsed.cleanSummary || title,
      sourceUrl,
      verificationStatus: 'officially_verified',
      isReferenceFixture: false,
    })
    .returning({ id: rbiPolicyEvents.id });

  if (created && rbiInstId) {
    await db.insert(rateHistory).values({
      institutionId: rbiInstId,
      rateKind: 'benchmark',
      label: 'RBI Policy Repo Rate',
      previousRate: parsed.previousRepoRate !== null ? parsed.previousRepoRate.toFixed(3) : null,
      revisedRate: parsed.repoRate.toFixed(3),
      deltaBps: parsed.repoDeltaBps,
      effectiveDate: parsed.effectiveDate,
      verificationStatus: 'officially_verified',
      sourceUrl,
    });
  }

  return created?.id ?? null;
}

export async function runIngestionPipeline(
  db: Database,
  sources: MonitoredSource[] = DEFAULT_MONITORED_SOURCES,
): Promise<IngestionRunSummary> {
  const allInsts = await db.select().from(institutions);
  const instBySlug = new Map(allInsts.map((i) => [i.slug, i.id]));

  const aliasRows = await db
    .select({
      institutionId: institutionAliases.institutionId,
      alias: institutionAliases.alias,
      institutionSlug: institutions.slug,
      institutionName: institutions.name,
    })
    .from(institutionAliases)
    .innerJoin(institutions, eq(institutionAliases.institutionId, institutions.id));

  const aliases: InstitutionAliasRecord[] = aliasRows;

  let totalItemsFound = 0;
  let totalIngested = 0;
  let rbiEventsUpserted = 0;
  let needsReviewCount = 0;
  const errors: Array<{ source: string; error: string }> = [];

  for (const source of sources) {
    let itemsFound = 0;
    let itemsIngested = 0;
    let sourceRbiEventId: string | null = null;
    let sourceNeedsReview = false;
    let reviewError: string | null = null;

    try {
      const xml = await fetchWithRetry(source.url, 1);
      const feedItems = parseRssOrAtom(xml).slice(0, 25);
      itemsFound = feedItems.length;
      totalItemsFound += itemsFound;

      for (const item of feedItems) {
        const canonicalUrl = canonicalizeUrl(item.link);

        // Deep-fetch official RBI policy circulars so Repo/SDF/MSF/Bank Rate & effective dates are captured
        if (source.sourceType === 'official_rbi') {
          const isPotentialRateCircular =
            /liquidity adjustment facility|bank rate|monetary policy statement|monetary policy committee/i.test(
              item.title,
            );

          if (isPotentialRateCircular) {
            try {
              const html = await fetchWithRetry(canonicalUrl, 1);
              const rbiParsed = parseRbiNotificationHtml(item.title, html, item.pubDate);

              if (rbiParsed.isPolicyRateEvent) {
                if (rbiParsed.uncertain) {
                  sourceNeedsReview = true;
                  needsReviewCount++;
                  reviewError = rbiParsed.uncertaintyReason ?? 'Uncertain RBI policy circular parsing.';
                } else {
                  const upsertedId = await upsertRbiPolicyFromParsed(
                    db,
                    instBySlug.get('rbi') ?? null,
                    canonicalUrl,
                    item.title,
                    rbiParsed,
                  );
                  if (upsertedId) {
                    sourceRbiEventId = upsertedId;
                    rbiEventsUpserted++;
                  }
                }
              }
            } catch (err) {
              sourceNeedsReview = true;
              needsReviewCount++;
              reviewError =
                err instanceof Error ? `Failed to fetch RBI circular: ${err.message}` : 'RBI circular fetch failed';
            }
          }
        }

        const extracted = extractRateEvent(item.title, item.description, source.sourceType, aliases);
        if (!extracted.isRelevant) continue;

        const instId = extracted.institutionId ?? (source.institutionSlug ? instBySlug.get(source.institutionSlug) ?? null : null);
        const contentHash = await computeContentHash(item.title, canonicalUrl, instId);
        const existing = await db
          .select({ id: announcements.id })
          .from(announcements)
          .where(eq(announcements.contentHash, contentHash))
          .limit(1);

        if (existing.length > 0) continue;

        const isoDate = normalizeDateToISO(item.pubDate);
        const slug = slugifyAnnouncement(item.title, contentHash);
        const clusterKey = `${extracted.institutionSlug ?? 'rbi'}:${extracted.category}:${isoDate}`;

        const [existingCluster] = await db
          .select({ id: announcements.id })
          .from(announcements)
          .where(eq(announcements.eventClusterKey, clusterKey))
          .limit(1);

        const [inserted] = await db
          .insert(announcements)
          .values({
            institutionId: instId,
            slug,
            title: item.title.slice(0, 240),
            category: extracted.category,
            productCategory: extracted.productCategory,
            benchmarkType: extracted.benchmarkType,
            previousRate: extracted.previousRate !== null ? extracted.previousRate.toFixed(3) : null,
            revisedRate: extracted.revisedRate !== null ? extracted.revisedRate.toFixed(3) : null,
            deltaBps: extracted.deltaBps,
            announcementDate: isoDate,
            publicationDate: isoDate,
            effectiveDate: extracted.verificationStatus === 'officially_verified' ? isoDate : null,
            customerCategory: 'All Eligible Customers',
            verificationStatus: extracted.verificationStatus,
            summary: (item.description || item.title).slice(0, 600),
            customerImplication: extracted.customerImplication,
            canonicalUrl,
            contentHash,
            eventClusterKey: clusterKey,
            canonicalEventId: existingCluster?.id ?? null,
            isReferenceFixture: false,
          })
          .returning({ id: announcements.id });

        if (inserted) {
          await db.insert(announcementSources).values({
            announcementId: inserted.id,
            sourceUrl: canonicalUrl,
            publisher: source.publisher,
            sourceType: source.sourceType,
          });
          itemsIngested++;
          totalIngested++;
        }
      }

      await db.insert(sourceChecks).values({
        institutionId: source.institutionSlug ? instBySlug.get(source.institutionSlug) ?? null : null,
        productCategory: source.sourceType === 'official_rbi' ? 'policy_rate' : null,
        rbiEventId: sourceRbiEventId,
        sourceName: source.name,
        sourceUrl: source.url,
        sourceType: source.sourceType,
        status: sourceNeedsReview ? 'needs_review' : 'success',
        itemsFound,
        itemsIngested,
        errorMessage: reviewError,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown ingestion error';
      errors.push({ source: source.name, error: msg });
      await db.insert(sourceChecks).values({
        institutionId: source.institutionSlug ? instBySlug.get(source.institutionSlug) ?? null : null,
        productCategory: source.sourceType === 'official_rbi' ? 'policy_rate' : null,
        sourceName: source.name,
        sourceUrl: source.url,
        sourceType: source.sourceType,
        status: 'failed',
        itemsFound,
        itemsIngested,
        errorMessage: msg.slice(0, 400),
      });
    }
  }

  return {
    sourcesChecked: sources.length,
    totalItemsFound,
    totalIngested,
    rbiEventsUpserted,
    needsReviewCount,
    errors,
  };
}
