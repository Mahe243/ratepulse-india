import type { DataStatusCode, DataStatusSummary } from '../../domain/types';

export interface EvaluateDataStatusInput {
  institutionSlug?: string;
  productCategory?: string;
  hasRateRecords: boolean;
  hasRecentRateChange: boolean;
  /** Latest rate values when RATE_CHANGED applies */
  previousRate?: string | null;
  revisedRate?: string | null;
  effectiveDate?: string | null;
  /** Validity date of the rate card (YYYY-MM-DD); if < today, status is EXPIRED */
  validityDate?: string | null;
  /** Reference date for expiry comparison (defaults to current IST date) */
  todayIso?: string;
  /** For repo-linked benchmarks: the RBI repo rate that the bank's page currently reflects */
  isRepoLinked?: boolean;
  benchmarkLinkedRepoRate?: number | null;
  latestAttempt: {
    status: string;
    checkedAt: Date;
    sourceUrl: string;
    sourceType?: string;
    errorMessage: string | null;
    rbiEventId: string | null;
  } | null;
  latestSuccess: {
    checkedAt: Date;
    sourceUrl: string;
    sourceType?: string;
    rbiEventId: string | null;
  } | null;
  latestRbiEvent: {
    id: string;
    announcementDate: string;
    repoRate?: number | null;
  } | null;
}

function getTodayIST(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

function formatShortDate(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(d);
}

function formatShortTime(d: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(d);
}

/**
 * 7-state verification evaluator.
 * Precedence (first matching condition wins):
 * 1. NO_DATA_YET
 * 2. CHECK_FAILED
 * 3. NOT_CHECKED_SINCE_EVENT
 * 4. EXPIRED
 * 5. SOURCE_STALE
 * 6. RATE_CHANGED
 * 7. CHECKED_UNCHANGED
 */
export function evaluateDataStatus(input: EvaluateDataStatusInput): DataStatusSummary {
  const {
    institutionSlug,
    productCategory,
    hasRateRecords,
    hasRecentRateChange,
    previousRate,
    revisedRate,
    effectiveDate,
    validityDate,
    todayIso = getTodayIST(),
    isRepoLinked = false,
    benchmarkLinkedRepoRate = null,
    latestAttempt,
    latestSuccess,
    latestRbiEvent,
  } = input;

  const isPrimaryAttempt = latestAttempt !== null && latestAttempt.sourceType !== 'financial_news';
  const isPrimarySuccess = latestSuccess !== null && latestSuccess.sourceType !== 'financial_news';

  const lastAttemptedAt = isPrimaryAttempt ? latestAttempt.checkedAt.toISOString() : null;
  const lastSuccessfulAt = isPrimarySuccess ? latestSuccess.checkedAt.toISOString() : null;
  const sourceUrl =
    (isPrimaryAttempt ? latestAttempt.sourceUrl : null) ??
    (isPrimarySuccess ? latestSuccess.sourceUrl : null);

  const attemptFailed =
    isPrimaryAttempt &&
    (latestAttempt.status === 'failed' || latestAttempt.status === 'needs_review');

  const lastError = attemptFailed ? latestAttempt.errorMessage : null;

  let status: DataStatusCode;
  let message: string;

  if (!hasRateRecords) {
    status = 'NO_DATA_YET';
    message = "We don't track this yet.";
  } else if (attemptFailed && latestAttempt) {
    status = 'CHECK_FAILED';
    message = `Couldn't reach the bank's page on ${formatShortDate(latestAttempt.checkedAt)}.`;
  } else if (
    !isPrimarySuccess ||
    (latestRbiEvent &&
      latestSuccess.checkedAt.getTime() < new Date(latestRbiEvent.announcementDate).getTime())
  ) {
    status = 'NOT_CHECKED_SINCE_EVENT';
    message = latestRbiEvent
      ? `Not checked since RBI's ${formatShortDate(latestRbiEvent.announcementDate)} decision.`
      : 'Not checked against the primary source yet.';
  } else if (validityDate && validityDate < todayIso) {
    status = 'EXPIRED';
    message = `Bank's rate card expired on ${formatShortDate(validityDate)}.`;
  } else if (
    isRepoLinked &&
    benchmarkLinkedRepoRate !== null &&
    latestRbiEvent?.repoRate !== null &&
    latestRbiEvent?.repoRate !== undefined &&
    Math.abs(benchmarkLinkedRepoRate - latestRbiEvent.repoRate) > 0.001
  ) {
    status = 'SOURCE_STALE';
    message = "Bank hasn't updated its page since RBI's change.";
  } else if (hasRecentRateChange) {
    status = 'RATE_CHANGED';
    if (previousRate && revisedRate && effectiveDate) {
      message = `Revised ${Number(previousRate).toFixed(2)}% → ${Number(revisedRate).toFixed(2)}% from ${formatShortDate(effectiveDate)}.`;
    } else if (revisedRate && effectiveDate) {
      message = `Revised to ${Number(revisedRate).toFixed(2)}% from ${formatShortDate(effectiveDate)}.`;
    } else {
      message = 'Verified rate revision recorded from primary source.';
    }
  } else {
    status = 'CHECKED_UNCHANGED';
    message = `Checked ${formatShortTime(latestSuccess.checkedAt)}, no change yet.`;
  }

  return {
    status,
    institutionSlug,
    productCategory,
    sourceUrl,
    lastAttemptedAt,
    lastSuccessfulAt,
    lastError,
    rbiEventId: latestRbiEvent?.id ?? null,
    rbiEventDate: latestRbiEvent?.announcementDate ?? null,
    message,
  };
}
