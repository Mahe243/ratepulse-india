import { describe, expect, it } from 'vitest';
import { resolveLendingRangeDisplay } from '../../src/domain/finance/lendingRange';

describe('Lending spread & effective range handling', () => {
  it('never defaults unknown (null) spread to 0% or produces an effective range equal to benchmark', () => {
    const res = resolveLendingRangeDisplay({
      benchmarkRate: 8.15,
      spreadMin: null,
      spreadMax: null,
      effectiveRateMin: null,
      effectiveRateMax: null,
    });
    expect(res.spreadAvailable).toBe(false);
    expect(res.effectiveRangeAvailable).toBe(false);
    expect(res.spreadLabel).toContain('Not published');
    expect(res.effectiveRangeLabel).not.toContain('8.15%');
  });

  it('computes effective range when verified spread range is provided', () => {
    const res = resolveLendingRangeDisplay({
      benchmarkRate: 5.5,
      spreadMin: 2.6,
      spreadMax: 8.05,
      effectiveRateMin: null,
      effectiveRateMax: null,
    });
    expect(res.spreadAvailable).toBe(true);
    expect(res.effectiveRangeAvailable).toBe(true);
    expect(res.effectiveRangeLabel).toBe('8.10% to 13.55%');
  });

  it('uses explicit published effective home-loan range when available', () => {
    const res = resolveLendingRangeDisplay({
      benchmarkRate: 5.5,
      spreadMin: null,
      spreadMax: null,
      effectiveRateMin: 8.75,
      effectiveRateMax: 10.05,
    });
    expect(res.spreadAvailable).toBe(false);
    expect(res.effectiveRangeAvailable).toBe(true);
    expect(res.effectiveRangeLabel).toBe('8.75% to 10.05%');
  });

  it('distinguishes explicit 0.00% spread from unknown null spread', () => {
    const explicitZero = resolveLendingRangeDisplay({
      benchmarkRate: 8.65,
      spreadMin: 0,
      spreadMax: 0,
      effectiveRateMin: null,
      effectiveRateMax: null,
    });
    expect(explicitZero.spreadAvailable).toBe(true);
    expect(explicitZero.spreadLabel).toBe('0.00% to 0.00%');
    expect(explicitZero.effectiveRangeLabel).toBe('8.65%');
  });
});
