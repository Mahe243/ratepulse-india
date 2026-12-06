import { describe, expect, it } from 'vitest';
import { evaluateDataStatus } from '../../src/server/services/dataStatus';

describe('7-state verification model & precedence', () => {
  it('1. NO_DATA_YET takes precedence when no rate records exist', () => {
    const res = evaluateDataStatus({
      institutionSlug: 'axis-bank',
      productCategory: 'home_loan',
      hasRateRecords: false,
      hasRecentRateChange: false,
      latestAttempt: {
        status: 'success',
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://www.axisbank.com/rates',
        sourceType: 'official_bank',
        errorMessage: null,
        rbiEventId: null,
      },
      latestSuccess: {
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://www.axisbank.com/rates',
        sourceType: 'official_bank',
        rbiEventId: null,
      },
      latestRbiEvent: { id: 'rbi-1', announcementDate: '2026-12-04', repoRate: 6.0 },
    });
    expect(res.status).toBe('NO_DATA_YET');
    expect(res.message).toBe("We don't track this yet.");
  });

  it('2. CHECK_FAILED wins over stale/expired/unchanged when latest attempt failed', () => {
    const res = evaluateDataStatus({
      institutionSlug: 'kotak-mahindra-bank',
      hasRateRecords: true,
      hasRecentRateChange: false,
      latestAttempt: {
        status: 'failed',
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://www.kotak.com/rates',
        sourceType: 'official_bank',
        errorMessage: 'HTTP 404',
        rbiEventId: null,
      },
      latestSuccess: {
        checkedAt: new Date('2026-12-01T10:00:00Z'),
        sourceUrl: 'https://www.kotak.com/rates',
        sourceType: 'official_bank',
        rbiEventId: null,
      },
      latestRbiEvent: { id: 'rbi-1', announcementDate: '2026-12-04', repoRate: 6.0 },
    });
    expect(res.status).toBe('CHECK_FAILED');
    expect(res.message).toContain("Couldn't reach the bank's page on");
  });

  it('3. NOT_CHECKED_SINCE_EVENT when latest success predates RBI event or only media RSS ran', () => {
    const res = evaluateDataStatus({
      institutionSlug: 'sbi',
      hasRateRecords: true,
      hasRecentRateChange: false,
      latestAttempt: {
        status: 'success',
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://www.livemint.com/rss/money',
        sourceType: 'financial_news',
        errorMessage: null,
        rbiEventId: null,
      },
      latestSuccess: {
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://www.livemint.com/rss/money',
        sourceType: 'financial_news',
        rbiEventId: null,
      },
      latestRbiEvent: { id: 'rbi-1', announcementDate: '2026-12-04', repoRate: 6.0 },
    });
    expect(res.status).toBe('NOT_CHECKED_SINCE_EVENT');
    expect(res.message).toContain("Not checked since RBI's");
  });

  it('4. EXPIRED wins over SOURCE_STALE when rate card validity date is in the past (ICICI)', () => {
    const res = evaluateDataStatus({
      institutionSlug: 'icici-bank',
      hasRateRecords: true,
      hasRecentRateChange: false,
      validityDate: '2026-11-30',
      todayIso: '2026-12-05',
      isRepoLinked: true,
      benchmarkLinkedRepoRate: 5.5,
      latestAttempt: {
        status: 'success',
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://www.icici.bank.in/personal-banking/loans/home-loan/interest-rates',
        sourceType: 'official_bank',
        errorMessage: null,
        rbiEventId: 'rbi-1',
      },
      latestSuccess: {
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://www.icici.bank.in/personal-banking/loans/home-loan/interest-rates',
        sourceType: 'official_bank',
        rbiEventId: 'rbi-1',
      },
      latestRbiEvent: { id: 'rbi-1', announcementDate: '2026-12-04', repoRate: 6.0 },
    });
    expect(res.status).toBe('EXPIRED');
    expect(res.message).toContain("Bank's rate card expired on 30 Nov 2026.");
  });

  it('5. SOURCE_STALE when repo-linked bank page still reflects 5.50% vs RBI 6.00% (HDFC)', () => {
    const res = evaluateDataStatus({
      institutionSlug: 'hdfc-bank',
      hasRateRecords: true,
      hasRecentRateChange: false,
      todayIso: '2026-12-05',
      isRepoLinked: true,
      benchmarkLinkedRepoRate: 5.5,
      latestAttempt: {
        status: 'success',
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://homeloans.hdfc.bank.in/housing-loans/home-loans',
        sourceType: 'official_bank',
        errorMessage: null,
        rbiEventId: 'rbi-1',
      },
      latestSuccess: {
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://homeloans.hdfc.bank.in/housing-loans/home-loans',
        sourceType: 'official_bank',
        rbiEventId: 'rbi-1',
      },
      latestRbiEvent: { id: 'rbi-1', announcementDate: '2026-12-04', repoRate: 6.0 },
    });
    expect(res.status).toBe('SOURCE_STALE');
    expect(res.message).toBe("Bank hasn't updated its page since RBI's change.");
  });

  it('6. RATE_CHANGED formats previous -> revised and effective date (BoB)', () => {
    const res = evaluateDataStatus({
      institutionSlug: 'bank-of-baroda',
      hasRateRecords: true,
      hasRecentRateChange: true,
      previousRate: '8.150',
      revisedRate: '8.650',
      effectiveDate: '2026-12-05',
      isRepoLinked: true,
      benchmarkLinkedRepoRate: 6.0,
      latestAttempt: {
        status: 'success',
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://www.bseindia.com/xml-data/corpfiling/AttachLive/3ccfec8b-f40c-4d34-9b3b-6920ec68a3a4.pdf',
        sourceType: 'official_bank',
        errorMessage: null,
        rbiEventId: 'rbi-1',
      },
      latestSuccess: {
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://www.bseindia.com/xml-data/corpfiling/AttachLive/3ccfec8b-f40c-4d34-9b3b-6920ec68a3a4.pdf',
        sourceType: 'official_bank',
        rbiEventId: 'rbi-1',
      },
      latestRbiEvent: { id: 'rbi-1', announcementDate: '2026-12-04', repoRate: 6.0 },
    });
    expect(res.status).toBe('RATE_CHANGED');
    expect(res.message).toBe('Revised 8.15% → 8.65% from 5 Dec 2026.');
  });

  it('7. CHECKED_UNCHANGED when current primary source was checked after RBI event', () => {
    const res = evaluateDataStatus({
      institutionSlug: 'sbi',
      hasRateRecords: true,
      hasRecentRateChange: false,
      isRepoLinked: false,
      latestAttempt: {
        status: 'success',
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://sbi.bank.in/web/interest-rates/deposit-rates/retail-domestic-term-deposits',
        sourceType: 'official_bank',
        errorMessage: null,
        rbiEventId: 'rbi-1',
      },
      latestSuccess: {
        checkedAt: new Date('2026-12-05T00:00:00Z'),
        sourceUrl: 'https://sbi.bank.in/web/interest-rates/deposit-rates/retail-domestic-term-deposits',
        sourceType: 'official_bank',
        rbiEventId: 'rbi-1',
      },
      latestRbiEvent: { id: 'rbi-1', announcementDate: '2026-12-04', repoRate: 6.0 },
    });
    expect(res.status).toBe('CHECKED_UNCHANGED');
    expect(res.message).toContain('no change yet.');
  });
});
