export interface LendingRangeInput {
  benchmarkRate: number;
  spreadMin: number | null;
  spreadMax: number | null;
  effectiveRateMin: number | null;
  effectiveRateMax: number | null;
}

export interface LendingRangeDisplay {
  spreadAvailable: boolean;
  spreadLabel: string;
  effectiveRangeAvailable: boolean;
  effectiveRangeLabel: string;
}

/**
 * Computes human-readable spread and effective lending range without ever
 * assuming an unknown (null) spread equals 0%.
 */
export function resolveLendingRangeDisplay(input: LendingRangeInput): LendingRangeDisplay {
  const spreadAvailable = input.spreadMin !== null && input.spreadMax !== null;
  const spreadLabel = spreadAvailable
    ? `${input.spreadMin!.toFixed(2)}% to ${input.spreadMax!.toFixed(2)}%`
    : 'Not published (varies by credit profile)';

  if (input.effectiveRateMin !== null && input.effectiveRateMax !== null) {
    return {
      spreadAvailable,
      spreadLabel,
      effectiveRangeAvailable: true,
      effectiveRangeLabel:
        input.effectiveRateMin === input.effectiveRateMax
          ? `${input.effectiveRateMin.toFixed(2)}%`
          : `${input.effectiveRateMin.toFixed(2)}% to ${input.effectiveRateMax.toFixed(2)}%`,
    };
  }

  if (spreadAvailable) {
    const min = input.benchmarkRate + input.spreadMin!;
    const max = input.benchmarkRate + input.spreadMax!;
    return {
      spreadAvailable: true,
      spreadLabel,
      effectiveRangeAvailable: true,
      effectiveRangeLabel:
        min === max ? `${min.toFixed(2)}%` : `${min.toFixed(2)}% to ${max.toFixed(2)}%`,
    };
  }

  return {
    spreadAvailable: false,
    spreadLabel,
    effectiveRangeAvailable: false,
    effectiveRangeLabel: 'Benchmark only (final rate depends on spread)',
  };
}
