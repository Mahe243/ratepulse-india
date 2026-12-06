import { eq } from 'drizzle-orm';
import type { Database } from '../../db';
import { announcementSources, announcements, institutions } from '../../db/schema';
import { computeContentHash, slugifyAnnouncement } from './dedup';

export interface BankBseMapping {
  institutionSlug: string;
  scripCode: string;
}

export const BANK_BSE_SCRIPS: BankBseMapping[] = [
  { institutionSlug: 'sbi', scripCode: '500112' },
  { institutionSlug: 'hdfc-bank', scripCode: '500180' },
  { institutionSlug: 'icici-bank', scripCode: '532174' },
  { institutionSlug: 'axis-bank', scripCode: '532215' },
  { institutionSlug: 'kotak-mahindra-bank', scripCode: '500247' },
  { institutionSlug: 'bank-of-baroda', scripCode: '532134' },
  { institutionSlug: 'punjab-national-bank', scripCode: '532461' },
  { institutionSlug: 'canara-bank', scripCode: '532483' },
];

const BSE_RATE_KEYWORDS = [
  'rllr',
  'eblr',
  'mclr',
  'brllr',
  'repo',
  'lending rate',
  'interest rate',
  'term deposit',
  'fixed deposit',
];

function formatBseDate(d: Date): string {
  const ist = new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const y = ist.getFullYear();
  const m = String(ist.getMonth() + 1).padStart(2, '0');
  const day = String(ist.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

export interface BseAnnouncementSummary {
  checkedBanks: number;
  filingsMatched: number;
  queued: number;
  errors: string[];
}

/**
 * Polls BSE India corporate filings for the 8 monitored banks and queues rate-related PDFs
 * as `awaiting_verification` (never auto-verifies).
 */
export async function runBseAnnouncementMonitor(
  db: Database,
  fetcher: typeof fetch = fetch,
): Promise<BseAnnouncementSummary> {
  const allInsts = await db.select().from(institutions);
  const instBySlug = new Map(allInsts.map((i) => [i.slug, i]));

  const toDate = new Date();
  const fromDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const strFrom = formatBseDate(fromDate);
  const strTo = formatBseDate(toDate);

  let checkedBanks = 0;
  let filingsMatched = 0;
  let queued = 0;
  const errors: string[] = [];

  for (const bank of BANK_BSE_SCRIPS) {
    const inst = instBySlug.get(bank.institutionSlug);
    if (!inst) continue;

    checkedBanks++;
    const apiUrl = `https://api.bseindia.com/BseIndiaAPI/api/AnnSubCategoryGetData/w?strCat=-1&strPrevDate=${strFrom}&strScrip=${bank.scripCode}&strSearch=P&strToDate=${strTo}&strType=C`;

    try {
      const res = await fetcher(apiUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; RatePulseIndiaBot/1.0)',
          Referer: 'https://www.bseindia.com/',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        errors.push(`${bank.institutionSlug}: HTTP ${res.status}`);
        continue;
      }

      const data = (await res.json()) as {
        Table?: Array<{
          HEADLINE?: string;
          NEWSSUB?: string;
          ATTACHMENTNAME?: string;
          NEWS_DT?: string;
        }>;
      };

      for (const row of data.Table ?? []) {
        const headline = `${row.NEWSSUB ?? ''} ${row.HEADLINE ?? ''}`.trim();
        const lower = headline.toLowerCase();
        if (!BSE_RATE_KEYWORDS.some((kw) => lower.includes(kw))) continue;

        filingsMatched++;
        const pdfUrl = row.ATTACHMENTNAME
          ? `https://www.bseindia.com/xml-data/corpfiling/AttachLive/${row.ATTACHMENTNAME}`
          : `https://www.bseindia.com/stock-share-price/x/${bank.scripCode}/`;

        const contentHash = await computeContentHash(headline, pdfUrl, inst.id);
        const existing = await db
          .select({ id: announcements.id })
          .from(announcements)
          .where(eq(announcements.contentHash, contentHash))
          .limit(1);

        if (existing.length > 0) continue;

        const isoDate = row.NEWS_DT ? new Date(row.NEWS_DT).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
        const isDeposit = lower.includes('deposit');

        const [created] = await db
          .insert(announcements)
          .values({
            institutionId: inst.id,
            slug: slugifyAnnouncement(`${inst.shortName} ${headline}`, contentHash),
            title: `${inst.shortName} BSE Filing: ${headline}`.slice(0, 240),
            category: isDeposit ? 'deposit_rate' : 'lending_rate',
            productCategory: isDeposit ? 'fixed_deposit' : 'home_loan',
            announcementDate: isoDate,
            publicationDate: isoDate,
            effectiveDate: null,
            verificationStatus: 'awaiting_verification',
            summary: headline.slice(0, 600),
            customerImplication: 'Official exchange filing detected; awaiting review of attached PDF.',
            canonicalUrl: pdfUrl,
            contentHash,
            isReferenceFixture: false,
          })
          .returning({ id: announcements.id });

        if (created) {
          await db.insert(announcementSources).values({
            announcementId: created.id,
            sourceUrl: pdfUrl,
            publisher: 'BSE India Corporate Filings',
            sourceType: 'exchange_disclosure',
          });
          queued++;
        }
      }
    } catch (err) {
      errors.push(`${bank.institutionSlug}: ${err instanceof Error ? err.message : 'error'}`);
    }
  }

  return { checkedBanks, filingsMatched, queued, errors };
}
