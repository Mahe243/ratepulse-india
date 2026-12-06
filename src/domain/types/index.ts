export const VERIFICATION_STATUSES = [
  'officially_verified',
  'reported_by_media',
  'borrower_reported',
  'awaiting_verification',
  'rejected',
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const INSTITUTION_CATEGORIES = [
  'central_bank',
  'public_sector_bank',
  'private_sector_bank',
  'small_finance_bank',
  'hfc_nbfc',
] as const;

export type InstitutionCategory = (typeof INSTITUTION_CATEGORIES)[number];

export const LOAN_CATEGORIES = [
  'home_loan',
  'car_loan',
  'personal_loan',
  'education_loan',
  'lap',
  'msme_business',
] as const;

export type LoanCategory = (typeof LOAN_CATEGORIES)[number];

export const BENCHMARK_TYPES = [
  'RBI_REPO_DIRECT',
  'EBLR',
  'RLLR',
  'TBILL',
  'MCLR_1Y',
  'MCLR_6M',
  'MCLR_3M',
  'MCLR_1M',
  'MCLR_OVERNIGHT',
  'BASE_RATE',
  'BPLR',
] as const;

export type BenchmarkType = (typeof BENCHMARK_TYPES)[number];

export const EVIDENCE_SOURCE_TYPES = [
  'rate_card',
  'exchange_filing',
  'press_release',
  'circular_pdf',
  'media',
] as const;

export type EvidenceSourceType = (typeof EVIDENCE_SOURCE_TYPES)[number];

export const DEPOSIT_CATEGORIES = [
  'fixed_deposit',
  'senior_citizen_fd',
  'savings_account',
  'recurring_deposit',
  'special_fd',
] as const;

export type DepositCategory = (typeof DEPOSIT_CATEGORIES)[number];

export const PAYOUT_TYPES = [
  'cumulative',
  'quarterly',
  'monthly',
  'at_maturity',
] as const;

export type PayoutType = (typeof PAYOUT_TYPES)[number];

export const COMPOUNDING_FREQUENCIES = [
  'monthly',
  'quarterly',
  'half_yearly',
  'yearly',
] as const;

export type CompoundingFrequency = (typeof COMPOUNDING_FREQUENCIES)[number];

export const REPORT_TYPES = [
  'home_loan_rate_revised',
  'emi_changed_after_reset',
  'fd_rate_revised',
  'savings_rate_changed',
] as const;

export type ReportType = (typeof REPORT_TYPES)[number];

export const DATA_STATUS_CODES = [
  'NO_DATA_YET',
  'CHECK_FAILED',
  'NOT_CHECKED_SINCE_EVENT',
  'EXPIRED',
  'SOURCE_STALE',
  'RATE_CHANGED',
  'CHECKED_UNCHANGED',
] as const;

export type DataStatusCode = (typeof DATA_STATUS_CODES)[number];

export interface DataStatusSummary {
  status: DataStatusCode;
  institutionSlug?: string;
  productCategory?: string;
  sourceUrl: string | null;
  lastAttemptedAt: string | null;
  lastSuccessfulAt: string | null;
  lastError: string | null;
  rbiEventId: string | null;
  rbiEventDate: string | null;
  message: string;
}

export interface OverviewBankSummaryCounts {
  totalBanks: number;
  rateChanged: number;
  checkedUnchanged: number;
  sourceStale: number;
  expired: number;
  notCheckedSinceEvent: number;
  checkFailed: number;
  noDataYet: number;
}

