/**
 * Formats a number in Indian Rupee notation (e.g., ₹1,00,000).
 */
export function formatINR(amount: number, decimals = 0): string {
  if (!Number.isFinite(amount)) {
    return '₹0';
  }
  const isNegative = amount < 0;
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  return isNegative ? `-₹${formatted}` : `₹${formatted}`;
}

/**
 * Formats an interest rate percentage (e.g., 8.50%).
 */
export function formatPercent(rate: number, decimals = 2): string {
  if (!Number.isFinite(rate)) {
    return '0.00%';
  }
  return `${rate.toFixed(decimals)}%`;
}

/**
 * Formats basis points with an explicit sign (e.g., +25 bps, -25 bps, 0 bps).
 */
export function formatBps(bps: number): string {
  if (!Number.isFinite(bps) || bps === 0) {
    return '0 bps';
  }
  const rounded = Math.round(bps);
  return rounded > 0 ? `+${rounded} bps` : `${rounded} bps`;
}

/**
 * Converts a rate difference (revised - previous) into integer basis points.
 */
export function rateDeltaToBps(previousRate: number, revisedRate: number): number {
  return Math.round((revisedRate - previousRate) * 100);
}

/**
 * Converts basis points to percentage points.
 */
export function bpsToPercent(bps: number): number {
  return bps / 100;
}
