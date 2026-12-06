import { describe, expect, it } from 'vitest';
import {
  calculateEMI,
  calculateFDMaturity,
  calculateLoanImpact,
  calculateSavingsInterest,
  calculateTenureForEMI,
  formatBps,
  formatINR,
  formatPercent,
  rateDeltaToBps,
} from '../../src/domain/finance';

describe('Indian currency and rate formatters', () => {
  it('formats INR using Indian lakh/crore grouping', () => {
    expect(formatINR(100000)).toBe('₹1,00,000');
    expect(formatINR(12500000)).toBe('₹1,25,00,000');
    expect(formatINR(-4500)).toBe('-₹4,500');
  });

  it('formats basis points and percentages', () => {
    expect(formatBps(25)).toBe('+25 bps');
    expect(formatBps(-50)).toBe('-50 bps');
    expect(formatBps(0)).toBe('0 bps');
    expect(formatPercent(8.5)).toBe('8.50%');
    expect(rateDeltaToBps(8.5, 8.75)).toBe(25);
    expect(rateDeltaToBps(6.5, 6.25)).toBe(-25);
  });
});

describe('Loan EMI and tenure calculations', () => {
  it('computes standard reducing-balance EMI accurately', () => {
    // ₹50,00,000 at 8.50% for 20 years (240 months) => ~₹43,391.16
    const emi = calculateEMI(5000000, 8.5, 240);
    expect(emi).toBeCloseTo(43391.16, 1);
  });

  it('handles zero-interest edge case', () => {
    expect(calculateEMI(120000, 0, 12)).toBe(10000);
    const tenure = calculateTenureForEMI(120000, 0, 10000);
    expect(tenure.possible).toBe(true);
    expect(tenure.roundedMonths).toBe(12);
  });

  it('computes tenure extension when rate increases and detects negative amortization', () => {
    const baselineEmi = calculateEMI(5000000, 8.5, 240);
    const impact = calculateLoanImpact({
      principal: 5000000,
      annualRatePercent: 8.5,
      remainingTenureMonths: 240,
    });

    const plus50 = impact.scenarios.find((s) => s.deltaBps === 50)!;
    expect(plus50.newRatePercent).toBe(9.0);
    expect(plus50.adjustEmi.newEmi).toBeGreaterThan(baselineEmi);
    expect(plus50.extendTenure.possible).toBe(true);
    expect(plus50.extendTenure.newTenureMonths!).toBeGreaterThan(240);

    // Extreme rate hike where monthly interest exceeds baseline EMI
    const extreme = calculateTenureForEMI(5000000, 12.0, baselineEmi);
    expect(extreme.possible).toBe(false);
    expect(extreme.reason).toContain('EMI increase is required');
  });

  it('recalculates baseline tenure and additional interest accurately when currentEmiOverride is set', () => {
    const res = calculateLoanImpact(
      {
        principal: 5000000,
        annualRatePercent: 8.5,
        remainingTenureMonths: 240,
        currentEmiOverride: 50000,
      },
      [100],
    );

    expect(res.baseline.usingEmiOverride).toBe(true);
    expect(res.baseline.emiPossible).toBe(true);
    expect(res.baseline.effectiveTenureMonths).toBe(175);

    const plus100 = res.scenarios[0]!;
    expect(plus100.newRatePercent).toBe(9.5);
    expect(plus100.extendTenure.possible).toBe(true);
    expect(plus100.extendTenure.newTenureMonths).toBe(199);
    expect(plus100.extendTenure.tenureDeltaMonths).toBe(24);
    expect(plus100.extendTenure.interestDelta!).toBeGreaterThan(1_150_000);
  });

  it('flags impossible currentEmiOverride when EMI does not cover monthly interest', () => {
    const res = calculateLoanImpact(
      {
        principal: 5000000,
        annualRatePercent: 8.5,
        remainingTenureMonths: 240,
        currentEmiOverride: 30000,
      },
      [100],
    );
    expect(res.baseline.emiPossible).toBe(false);
    expect(res.scenarios).toHaveLength(0);
  });
});

describe('Fixed Deposit & Savings calculations', () => {
  it('computes quarterly compounded cumulative FD maturity', () => {
    // ₹1,00,000 at 7.00% for 365 days compounded quarterly => ₹1,07,185.90
    const res = calculateFDMaturity({
      principal: 100000,
      annualRatePercent: 7.0,
      tenureDays: 365,
      compoundingFrequency: 'quarterly',
      payoutType: 'cumulative',
    });
    expect(res.maturityAmount).toBeCloseTo(107185.9, 1);
    expect(res.effectiveAnnualYieldPercent).toBeCloseTo(7.1859, 3);
  });

  it('computes monthly payout FD without compounding principal', () => {
    const res = calculateFDMaturity({
      principal: 120000,
      annualRatePercent: 7.0,
      tenureDays: 365,
      compoundingFrequency: 'quarterly',
      payoutType: 'monthly',
    });
    expect(res.maturityAmount).toBe(120000);
    expect(res.totalInterest).toBeCloseTo(8400, 2);
    expect(res.periodicPayout).toBeCloseTo(700, 2);
  });

  it('computes progressive vs flat-tier savings account interest', () => {
    const slabs = [
      { upToInr: 100000, annualRatePercent: 3.0 },
      { upToInr: null, annualRatePercent: 5.0 },
    ];
    const prog = calculateSavingsInterest({
      averageDailyBalance: 200000,
      days: 365,
      slabs,
      calculationMode: 'progressive',
    });
    // 1L * 3% + 1L * 5% = 3000 + 5000 = 8000
    expect(prog.totalInterest).toBeCloseTo(8000, 2);

    const flat = calculateSavingsInterest({
      averageDailyBalance: 200000,
      days: 365,
      slabs,
      calculationMode: 'flat_tier',
    });
    // 2L * 5% = 10000
    expect(flat.totalInterest).toBeCloseTo(10000, 2);
  });
});
