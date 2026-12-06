import { describe, expect, it } from 'vitest';
import {
  borrowerReportInputSchema,
  containsSensitivePII,
  fdCalculatorInputSchema,
  loanCalculatorInputSchema,
} from '../../src/domain/validation/schemas';

describe('PII guard and borrower report validation', () => {
  it('detects PAN, Aadhaar, and long account numbers', () => {
    expect(containsSensitivePII('My PAN is ABCDE1234F')).toBe(true);
    expect(containsSensitivePII('Aadhaar 1234 5678 9012')).toBe(true);
    expect(containsSensitivePII('Loan account 1234567890123')).toBe(true);
    expect(containsSensitivePII('Home loan EBLR reset from 8.75% to 8.50%')).toBe(false);
  });

  it('rejects borrower report containing PII in notes', () => {
    const res = borrowerReportInputSchema.safeParse({
      institutionId: '11111111-1111-4111-8111-111111111111',
      reportType: 'home_loan_rate_revised',
      productCategory: 'home_loan',
      benchmarkType: 'EBLR',
      previousRate: 8.75,
      revisedRate: 8.5,
      effectiveDate: '2026-11-01',
      notes: 'Account 987654321012345 revised',
    });
    expect(res.success).toBe(false);
  });

  it('accepts clean anonymous borrower report', () => {
    const res = borrowerReportInputSchema.safeParse({
      institutionId: '11111111-1111-4111-8111-111111111111',
      reportType: 'home_loan_rate_revised',
      productCategory: 'home_loan',
      benchmarkType: 'EBLR',
      previousRate: 8.75,
      revisedRate: 8.5,
      effectiveDate: '2026-11-01',
      supportingUrl: 'https://sbi.co.in/rates',
      notes: 'Quarterly EBLR reset effective Nov 1.',
    });
    expect(res.success).toBe(true);
  });
});

describe('Calculator Zod input validation', () => {
  it('rejects negative principal, zero tenure, and invalid FD tenure', () => {
    expect(
      loanCalculatorInputSchema.safeParse({
        principal: -50000,
        annualRatePercent: 8.5,
        remainingTenureMonths: 240,
      }).success,
    ).toBe(false);

    expect(
      loanCalculatorInputSchema.safeParse({
        principal: 500000,
        annualRatePercent: 8.5,
        remainingTenureMonths: 0,
      }).success,
    ).toBe(false);

    expect(
      fdCalculatorInputSchema.safeParse({
        principal: 100000,
        annualRatePercent: 7.0,
        tenureDays: 3,
        compoundingFrequency: 'quarterly',
        payoutType: 'cumulative',
      }).success,
    ).toBe(false);
  });
});
