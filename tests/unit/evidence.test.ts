import { describe, expect, it } from 'vitest';
import {
  validateQuoteAgainstSnapshot,
  validateSourceTypeForUrl,
} from '../../src/server/services/evidence';

describe('Reproducible source evidence & N-12 validation', () => {
  it('rejects a quote that does not match its stored snapshot', () => {
    const res = validateQuoteAgainstSnapshot({
      quotedText: 'For Retail Loans applicable BRLLR is 8.65% w.e.f. 05th December 2026',
      snapshotExcerpt: 'For Retail Loans applicable BRLLR is 8.15% w.e.f. 08.10.2026. 1-Year MCLR is 8.85%.',
      snapshotRetrievalStatus: 'success',
      expectedRate: 8.65,
      sourceType: 'rate_card',
      sourceUrl: 'https://bankofbaroda.bank.in/interest-rate-and-service-charges/retail-loans-interest-rates',
    });
    expect(res.valid).toBe(false);
    expect(res.reason).toContain('does not match the stored source snapshot');
  });

  it('rejects mismatched sourceType for bank rate card or BSE exchange filing URL', () => {
    const bobRateCardAsPress = validateSourceTypeForUrl(
      'press_release',
      'https://bankofbaroda.bank.in/interest-rate-and-service-charges/retail-loans-interest-rates',
    );
    expect(bobRateCardAsPress.valid).toBe(false);

    const bseAsRateCard = validateSourceTypeForUrl(
      'rate_card',
      'https://www.bseindia.com/xml-data/corpfiling/AttachLive/3ccfec8b-f40c-4d34-9b3b-6920ec68a3a4.pdf',
    );
    expect(bseAsRateCard.valid).toBe(false);
  });

  it('rejects media source from official verification', () => {
    const res = validateQuoteAgainstSnapshot({
      quotedText: 'BoB hiked BRLLR to 8.65%',
      snapshotExcerpt: 'BoB hiked BRLLR to 8.65%',
      snapshotRetrievalStatus: 'success',
      expectedRate: 8.65,
      sourceType: 'media',
      sourceUrl: 'https://www.livemint.com/money/bob-brllr',
    });
    expect(res.valid).toBe(false);
  });

  it('accepts verbatim quote matching snapshot, rate, and sourceType', () => {
    const res = validateQuoteAgainstSnapshot({
      quotedText: '1-Year MCLR: 8.85% w.e.f. 12.11.2026',
      snapshotExcerpt: 'Retail Loans ... 1-Year MCLR: 8.85% w.e.f. 12.11.2026 ...',
      snapshotRetrievalStatus: 'success',
      expectedRate: 8.85,
      sourceType: 'rate_card',
      sourceUrl: 'https://bankofbaroda.bank.in/interest-rate-and-service-charges/retail-loans-interest-rates',
    });
    expect(res.valid).toBe(true);
  });
});
