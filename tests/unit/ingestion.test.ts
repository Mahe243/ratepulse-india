import { describe, expect, it } from 'vitest';
import { computeContentHash, slugifyAnnouncement } from '../../src/server/ingestion/dedup';
import {
  extractRateEvent,
  extractRateNumbers,
  matchInstitution,
  type InstitutionAliasRecord,
} from '../../src/server/ingestion/extractor';
import { canonicalizeUrl, parseRssOrAtom } from '../../src/server/ingestion/parser';
import { parseRbiNotificationHtml } from '../../src/server/ingestion/rbiParser';

const SAMPLE_ALIASES: InstitutionAliasRecord[] = [
  {
    institutionId: '11111111-1111-1111-1111-111111111111',
    institutionSlug: 'rbi',
    institutionName: 'Reserve Bank of India',
    alias: 'RBI',
  },
  {
    institutionId: '22222222-2222-2222-2222-222222222222',
    institutionSlug: 'sbi',
    institutionName: 'State Bank of India',
    alias: 'State Bank of India',
  },
  {
    institutionId: '22222222-2222-2222-2222-222222222222',
    institutionSlug: 'sbi',
    institutionName: 'State Bank of India',
    alias: 'SBI',
  },
];

describe('RSS & URL parser', () => {
  it('parses RSS 2.0 items and strips CDATA/HTML', () => {
    const xml = `
      <rss><channel>
        <item>
          <title><![CDATA[RBI cuts repo rate from 6.50% to 6.25%]]></title>
          <link>https://www.rbi.org.in/press.aspx?id=123&amp;utm_source=rss</link>
          <pubDate>Wed, 09 Oct 2024 10:00:00 GMT</pubDate>
          <description><![CDATA[<p>MPC reduced the policy repo rate by 25 bps.</p>]]></description>
        </item>
      </channel></rss>
    `;
    const items = parseRssOrAtom(xml);
    expect(items).toHaveLength(1);
    expect(items[0]!.title).toBe('RBI cuts repo rate from 6.50% to 6.25%');
    expect(canonicalizeUrl(items[0]!.link)).toBe('https://www.rbi.org.in/press.aspx?id=123');
  });
});

describe('Rate extractor & verification boundaries', () => {
  it('matches institution aliases longest-first', () => {
    const match = matchInstitution('State Bank of India revises MCLR', SAMPLE_ALIASES);
    expect(match?.institutionSlug).toBe('sbi');
  });

  it('extracts from-to rates and basis points', () => {
    const nums = extractRateNumbers('RBI reduces policy repo rate from 6.50% to 6.25%');
    expect(nums.previousRate).toBe(6.5);
    expect(nums.revisedRate).toBe(6.25);
    expect(nums.deltaBps).toBe(-25);
  });

  it('never promotes financial_news to officially_verified', () => {
    const event = extractRateEvent(
      'SBI hikes FD rates by 25 bps',
      'State Bank of India has raised fixed deposit rates.',
      'financial_news',
      SAMPLE_ALIASES,
    );
    expect(event.isRelevant).toBe(true);
    expect(event.institutionSlug).toBe('sbi');
    expect(event.category).toBe('deposit_rate');
    expect(event.verificationStatus).toBe('reported_by_media');
  });

  it('marks official RBI releases with parsed rates as officially_verified', () => {
    const event = extractRateEvent(
      'RBI Monetary Policy Statement: Repo Rate reduced from 6.50% to 6.25%',
      'MPC cut repo rate by 25 bps.',
      'official_rbi',
      SAMPLE_ALIASES,
    );
    expect(event.verificationStatus).toBe('officially_verified');
    expect(event.deltaBps).toBe(-25);
  });
});

describe('Deduplication hashing', () => {
  it('produces deterministic SHA-256 hashes and URL slugs', async () => {
    const h1 = await computeContentHash('SBI EBLR Update', 'https://sbi.co.in/rates', 'id-1');
    const h2 = await computeContentHash('  sbi eblr update ', 'https://sbi.co.in/rates', 'id-1');
    expect(h1).toBe(h2);
    expect(slugifyAnnouncement('SBI EBLR Update!', h1)).toMatch(/^sbi-eblr-update-[a-f0-9]{8}$/);
  });
});

describe('RBI official circular HTML parser & relevance filter', () => {
  it('extracts Repo, SDF, MSF, and immediate effective date from RBI LAF HTML', () => {
    const html = `
      <div>RBI/2026-27/322 December 04, 2026
      As announced in the Monetary Policy Statement dated December 04, 2026, it has been decided
      by the Monetary Policy Committee (MPC) to increase the policy repo rate under the Liquidity
      Adjustment Facility (LAF) by 50 basis points from 5.50 per cent to 6.00 per cent with immediate effect.
      Consequently, the standing deposit facility (SDF) rate and marginal standing facility (MSF) rate
      stand adjusted to 5.75 per cent and 6.25 per cent respectively, with immediate effect.</div>
    `;
    const parsed = parseRbiNotificationHtml('Liquidity Adjustment Facility- Change in rates', html);
    expect(parsed.isPolicyRateEvent).toBe(true);
    expect(parsed.uncertain).toBe(false);
    expect(parsed.repoRate).toBe(6.0);
    expect(parsed.previousRepoRate).toBe(5.5);
    expect(parsed.repoDeltaBps).toBe(50);
    expect(parsed.sdfRate).toBe(5.75);
    expect(parsed.msfRate).toBe(6.25);
    expect(parsed.announcementDate).toBe('2026-12-04');
    expect(parsed.effectiveDate).toBe('2026-12-04');
  });

  it('flags uncertain extraction when expected rate numbers are missing', () => {
    const parsed = parseRbiNotificationHtml(
      'Liquidity Adjustment Facility- Change in rates',
      '<div>RBI/2026-27/322 December 04, 2026 See attached PDF.</div>',
    );
    expect(parsed.isPolicyRateEvent).toBe(true);
    expect(parsed.uncertain).toBe(true);
  });

  it('excludes unrelated gold loan, statistical supplement, and macro commentary stories', () => {
    const gold = extractRateEvent(
      'Gold loan interest rates: What decides your rate',
      'How to get the best deal on gold loans.',
      'financial_news',
      SAMPLE_ALIASES,
    );
    expect(gold.isRelevant).toBe(false);

    const wss = extractRateEvent(
      'Reserve Bank of India – Bulletin Weekly Statistical Supplement – Extract',
      'Weekly data extract.',
      'official_rbi',
      SAMPLE_ALIASES,
    );
    expect(wss.isRelevant).toBe(false);
  });
});
