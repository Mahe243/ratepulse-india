import type { CompoundingFrequency, PayoutType } from '../types';

export interface FDInput {
  principal: number;
  annualRatePercent: number;
  tenureDays: number;
  compoundingFrequency: CompoundingFrequency;
  payoutType: PayoutType;
}

export interface FDResult {
  principal: number;
  annualRatePercent: number;
  tenureDays: number;
  maturityAmount: number;
  totalInterest: number;
  periodicPayout: number | null;
  effectiveAnnualYieldPercent: number;
}

const COMPOUNDING_PERIODS_PER_YEAR: Record<CompoundingFrequency, number> = {
  monthly: 12,
  quarterly: 4,
  half_yearly: 2,
  yearly: 1,
};

/**
 * Calculates Fixed Deposit maturity and interest using Indian banking conventions (365-day year).
 * - Cumulative / at_maturity: compounds at `compoundingFrequency`.
 * - Monthly / quarterly payout: pays simple interest periodically on principal; maturity returns principal.
 */
export function calculateFDMaturity(input: FDInput): FDResult {
  const { principal, annualRatePercent, tenureDays, compoundingFrequency, payoutType } = input;
  if (principal <= 0 || tenureDays <= 0 || annualRatePercent < 0) {
    return {
      principal: Math.max(0, principal),
      annualRatePercent: Math.max(0, annualRatePercent),
      tenureDays: Math.max(0, tenureDays),
      maturityAmount: Math.max(0, principal),
      totalInterest: 0,
      periodicPayout: null,
      effectiveAnnualYieldPercent: 0,
    };
  }

  const years = tenureDays / 365;
  const r = annualRatePercent / 100;

  if (payoutType === 'monthly' || payoutType === 'quarterly') {
    const payoutsPerYear = payoutType === 'monthly' ? 12 : 4;
    const totalInterest = principal * r * years;
    const periodicPayout = (principal * r) / payoutsPerYear;
    return {
      principal,
      annualRatePercent,
      tenureDays,
      maturityAmount: principal,
      totalInterest,
      periodicPayout,
      effectiveAnnualYieldPercent: annualRatePercent,
    };
  }

  const n = COMPOUNDING_PERIODS_PER_YEAR[compoundingFrequency];
  const maturityAmount = principal * Math.pow(1 + r / n, n * years);
  const totalInterest = maturityAmount - principal;
  const effectiveAnnualYieldPercent = (Math.pow(1 + r / n, n) - 1) * 100;

  return {
    principal,
    annualRatePercent,
    tenureDays,
    maturityAmount,
    totalInterest,
    periodicPayout: null,
    effectiveAnnualYieldPercent,
  };
}

export interface SavingsSlab {
  upToInr: number | null; // null = infinity (top slab)
  annualRatePercent: number;
}

export interface SavingsInput {
  averageDailyBalance: number;
  days: number;
  slabs: SavingsSlab[];
  /**
   * 'progressive': each slab rate applies only to the balance slice within that tier (like income tax slabs).
   * 'flat_tier': the matching tier's rate applies to the entire balance.
   */
  calculationMode: 'progressive' | 'flat_tier';
}

export interface SavingsResult {
  averageDailyBalance: number;
  days: number;
  totalInterest: number;
  effectiveAnnualRatePercent: number;
}

/**
 * Estimates savings account interest using daily-product accrual (365-day year).
 */
export function calculateSavingsInterest(input: SavingsInput): SavingsResult {
  const { averageDailyBalance, days, slabs, calculationMode } = input;
  if (averageDailyBalance <= 0 || days <= 0 || slabs.length === 0) {
    return {
      averageDailyBalance: Math.max(0, averageDailyBalance),
      days: Math.max(0, days),
      totalInterest: 0,
      effectiveAnnualRatePercent: 0,
    };
  }

  const sorted = [...slabs].sort((a, b) => {
    if (a.upToInr === null) return 1;
    if (b.upToInr === null) return -1;
    return a.upToInr - b.upToInr;
  });

  let annualInterest = 0;

  if (calculationMode === 'flat_tier') {
    const matched = sorted.find((s) => s.upToInr === null || averageDailyBalance <= s.upToInr)
      ?? sorted[sorted.length - 1]!;
    annualInterest = averageDailyBalance * (matched.annualRatePercent / 100);
  } else {
    let lowerBound = 0;
    for (const slab of sorted) {
      if (averageDailyBalance <= lowerBound) break;
      const upper = slab.upToInr ?? averageDailyBalance;
      const taxableSlice = Math.max(0, Math.min(averageDailyBalance, upper) - lowerBound);
      annualInterest += taxableSlice * (slab.annualRatePercent / 100);
      lowerBound = upper;
    }
  }

  const totalInterest = (annualInterest * days) / 365;
  const effectiveAnnualRatePercent = (annualInterest / averageDailyBalance) * 100;

  return {
    averageDailyBalance,
    days,
    totalInterest,
    effectiveAnnualRatePercent,
  };
}
