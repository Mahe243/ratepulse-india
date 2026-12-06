import { bpsToPercent } from './formatters';

export interface LoanInput {
  principal: number;
  annualRatePercent: number;
  remainingTenureMonths: number;
  currentEmiOverride?: number;
}

export interface LoanScenarioAdjustEmi {
  newEmi: number;
  emiDelta: number;
  totalInterest: number;
  interestDelta: number;
  totalPayment: number;
}

export interface LoanScenarioExtendTenure {
  possible: boolean;
  newTenureMonths: number | null;
  tenureDeltaMonths: number | null;
  totalInterest: number | null;
  interestDelta: number | null;
  totalPayment: number | null;
  reason?: string;
}

export interface LoanScenarioResult {
  deltaBps: number;
  newRatePercent: number;
  adjustEmi: LoanScenarioAdjustEmi;
  extendTenure: LoanScenarioExtendTenure;
}

export interface LoanImpactResult {
  baseline: {
    principal: number;
    annualRatePercent: number;
    remainingTenureMonths: number;
    effectiveTenureMonths: number;
    usingEmiOverride: boolean;
    emi: number;
    emiPossible: boolean;
    emiImpossibleReason?: string;
    totalInterest: number;
    totalPayment: number;
  };
  scenarios: LoanScenarioResult[];
}

export const STANDARD_BPS_SCENARIOS = [-25, 10, 25, 50, 75, 100] as const;

/**
 * Standard reducing-balance EMI formula.
 * Handles 0% interest rate edge case deterministically.
 */
export function calculateEMI(
  principal: number,
  annualRatePercent: number,
  tenureMonths: number,
): number {
  if (principal <= 0 || tenureMonths <= 0 || annualRatePercent < 0) {
    return 0;
  }
  if (annualRatePercent === 0) {
    return principal / tenureMonths;
  }
  const monthlyRate = annualRatePercent / 1200;
  const factor = Math.pow(1 + monthlyRate, tenureMonths);
  return (principal * monthlyRate * factor) / (factor - 1);
}

/**
 * Computes exact remaining tenure (in months) needed to repay `principal`
 * at `annualRatePercent` while keeping `emi` constant.
 */
export function calculateTenureForEMI(
  principal: number,
  annualRatePercent: number,
  emi: number,
): { possible: boolean; exactMonths: number | null; roundedMonths: number | null; reason?: string } {
  if (principal <= 0 || emi <= 0 || annualRatePercent < 0) {
    return { possible: false, exactMonths: null, roundedMonths: null, reason: 'Invalid loan parameters.' };
  }
  if (annualRatePercent === 0) {
    const exactMonths = principal / emi;
    return { possible: true, exactMonths, roundedMonths: Math.ceil(exactMonths) };
  }
  const monthlyRate = annualRatePercent / 1200;
  const firstMonthInterest = principal * monthlyRate;

  if (emi <= firstMonthInterest) {
    return {
      possible: false,
      exactMonths: null,
      roundedMonths: null,
      reason: 'Monthly interest exceeds or equals your current EMI; an EMI increase is required.',
    };
  }

  const exactMonths = Math.log(emi / (emi - firstMonthInterest)) / Math.log(1 + monthlyRate);
  return {
    possible: true,
    exactMonths,
    roundedMonths: Math.ceil(exactMonths),
  };
}

/**
 * Evaluates a single hypothetical basis-point scenario against the consistent baseline.
 */
export function evaluateLoanScenario(
  principal: number,
  baselineRatePercent: number,
  effectiveTenureMonths: number,
  referenceEmi: number,
  baselineTotalInterest: number,
  deltaBps: number,
): LoanScenarioResult {
  const newRatePercent = Math.max(0, Number((baselineRatePercent + bpsToPercent(deltaBps)).toFixed(4)));

  // Option A: Adjust EMI, keep effective remaining tenure fixed
  const newEmi = calculateEMI(principal, newRatePercent, effectiveTenureMonths);
  const adjustTotalPayment = newEmi * effectiveTenureMonths;
  const adjustTotalInterest = Math.max(0, adjustTotalPayment - principal);

  // Option B: Maintain existing EMI, recalculate tenure at new rate
  const tenureResult = calculateTenureForEMI(principal, newRatePercent, referenceEmi);
  let extendTenure: LoanScenarioExtendTenure;

  if (!tenureResult.possible || tenureResult.exactMonths === null || tenureResult.roundedMonths === null) {
    extendTenure = {
      possible: false,
      newTenureMonths: null,
      tenureDeltaMonths: null,
      totalInterest: null,
      interestDelta: null,
      totalPayment: null,
      reason: tenureResult.reason,
    };
  } else {
    const extendTotalPayment = referenceEmi * tenureResult.exactMonths;
    const extendTotalInterest = Math.max(0, extendTotalPayment - principal);
    extendTenure = {
      possible: true,
      newTenureMonths: tenureResult.roundedMonths,
      tenureDeltaMonths: tenureResult.roundedMonths - effectiveTenureMonths,
      totalInterest: extendTotalInterest,
      interestDelta: extendTotalInterest - baselineTotalInterest,
      totalPayment: extendTotalPayment,
    };
  }

  return {
    deltaBps,
    newRatePercent,
    adjustEmi: {
      newEmi,
      emiDelta: newEmi - referenceEmi,
      totalInterest: adjustTotalInterest,
      interestDelta: adjustTotalInterest - baselineTotalInterest,
      totalPayment: adjustTotalPayment,
    },
    extendTenure,
  };
}

/**
 * Computes baseline loan metrics and hypothetical bps scenarios.
 * When `currentEmiOverride` is provided, recalculates the true baseline tenure and interest
 * at `annualRatePercent` using that EMI so baseline and revised scenarios are 100% consistent.
 */
export function calculateLoanImpact(
  input: LoanInput,
  bpsScenarios: readonly number[] = STANDARD_BPS_SCENARIOS,
): LoanImpactResult {
  const usingEmiOverride = Boolean(input.currentEmiOverride && input.currentEmiOverride > 0);

  if (usingEmiOverride && input.currentEmiOverride) {
    const overrideEmi = input.currentEmiOverride;
    const baseTenure = calculateTenureForEMI(input.principal, input.annualRatePercent, overrideEmi);

    if (!baseTenure.possible || baseTenure.exactMonths === null || baseTenure.roundedMonths === null) {
      return {
        baseline: {
          principal: input.principal,
          annualRatePercent: input.annualRatePercent,
          remainingTenureMonths: input.remainingTenureMonths,
          effectiveTenureMonths: input.remainingTenureMonths,
          usingEmiOverride: true,
          emi: overrideEmi,
          emiPossible: false,
          emiImpossibleReason: baseTenure.reason,
          totalInterest: 0,
          totalPayment: 0,
        },
        scenarios: [],
      };
    }

    const effectiveTenureMonths = baseTenure.roundedMonths;
    const baselineTotalPayment = overrideEmi * baseTenure.exactMonths;
    const baselineTotalInterest = Math.max(0, baselineTotalPayment - input.principal);

    const scenarios = bpsScenarios.map((deltaBps) =>
      evaluateLoanScenario(
        input.principal,
        input.annualRatePercent,
        effectiveTenureMonths,
        overrideEmi,
        baselineTotalInterest,
        deltaBps,
      ),
    );

    return {
      baseline: {
        principal: input.principal,
        annualRatePercent: input.annualRatePercent,
        remainingTenureMonths: input.remainingTenureMonths,
        effectiveTenureMonths,
        usingEmiOverride: true,
        emi: overrideEmi,
        emiPossible: true,
        totalInterest: baselineTotalInterest,
        totalPayment: baselineTotalPayment,
      },
      scenarios,
    };
  }

  const baselineEmi = calculateEMI(
    input.principal,
    input.annualRatePercent,
    input.remainingTenureMonths,
  );
  const baselineTotalPayment = baselineEmi * input.remainingTenureMonths;
  const baselineTotalInterest = Math.max(0, baselineTotalPayment - input.principal);

  const scenarios = bpsScenarios.map((deltaBps) =>
    evaluateLoanScenario(
      input.principal,
      input.annualRatePercent,
      input.remainingTenureMonths,
      baselineEmi,
      baselineTotalInterest,
      deltaBps,
    ),
  );

  return {
    baseline: {
      principal: input.principal,
      annualRatePercent: input.annualRatePercent,
      remainingTenureMonths: input.remainingTenureMonths,
      effectiveTenureMonths: input.remainingTenureMonths,
      usingEmiOverride: false,
      emi: baselineEmi,
      emiPossible: true,
      totalInterest: baselineTotalInterest,
      totalPayment: baselineTotalPayment,
    },
    scenarios,
  };
}
