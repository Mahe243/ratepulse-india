import type { DataStatusSummary, OverviewBankSummaryCounts } from '../../domain/types';

export interface InstitutionItem {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  category: string;
  officialWebsite: string;
  ratesPageUrl: string;
}

export interface RbiPolicyEventItem {
  id: string;
  repoRate: string;
  sdfRate: string;
  msfRate: string;
  bankRate: string;
  mpcStance: string;
  repoDeltaBps: number;
  announcementDate: string;
  effectiveDate: string;
  title: string;
  summary: string;
  sourceUrl: string;
  verificationStatus: string;
  isReferenceFixture: boolean;
}

export interface AnnouncementItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  productCategory: string;
  benchmarkType: string | null;
  previousRate: string | null;
  revisedRate: string | null;
  deltaBps: number | null;
  announcementDate: string;
  publicationDate?: string;
  effectiveDate: string | null;
  customerCategory?: string;
  verificationStatus: string;
  summary?: string;
  customerImplication?: string;
  canonicalUrl: string | null;
  isReferenceFixture: boolean;
  institutionSlug: string | null;
  institutionName: string | null;
  institutionShortName?: string | null;
}

export interface LendingRateItem {
  id: string;
  loanCategory: string;
  benchmarkType: string;
  benchmarkRate: string;
  spreadMin: string | null;
  spreadMax: string | null;
  effectiveRateMin: string | null;
  effectiveRateMax: string | null;
  announcementDate: string;
  effectiveDate: string;
  verificationStatus: string;
  sourceUrl: string;
  sourceType?: string;
  sourceEvidence?: string | null;
  validityDate?: string | null;
  rowStatus?: DataStatusSummary;
  notes: string | null;
  isReferenceFixture: boolean;
  institutionSlug: string;
  institutionName: string;
  institutionShortName: string;
}

export interface DepositRateItem {
  id: string;
  depositCategory: string;
  tenureLabel: string;
  tenureMinDays: number;
  tenureMaxDays: number;
  generalRate: string;
  seniorRate: string | null;
  isCallable: boolean;
  payoutType: string;
  minDepositInr: string | null;
  announcementDate: string;
  effectiveDate: string;
  verificationStatus: string;
  sourceUrl: string;
  notes: string | null;
  isReferenceFixture: boolean;
  institutionSlug: string;
  institutionName: string;
  institutionShortName: string;
}

export interface BorrowerReportItem {
  id: string;
  reportType: string;
  productCategory: string;
  benchmarkType: string | null;
  previousRate: string;
  revisedRate: string;
  effectiveDate: string;
  supportingUrl: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
  institutionName: string;
  institutionShortName: string;
  institutionSlug: string;
}

export interface OverviewResponse {
  dataStatus: DataStatusSummary;
  bankSummaryCounts?: OverviewBankSummaryCounts | null;
  latestRbiPolicy: RbiPolicyEventItem | null;
  recentAnnouncements: AnnouncementItem[];
  recentLendingUpdates: Array<{
    id: string;
    loanCategory: string;
    benchmarkType: string;
    benchmarkRate: string;
    effectiveRateMin: string | null;
    effectiveRateMax: string | null;
    effectiveDate: string;
    verificationStatus: string;
    sourceUrl: string;
    isReferenceFixture: boolean;
    institutionName: string;
    institutionShortName: string;
    institutionSlug: string;
  }>;
  recentDepositUpdates: Array<{
    id: string;
    depositCategory: string;
    tenureLabel: string;
    generalRate: string;
    seniorRate: string | null;
    effectiveDate: string;
    verificationStatus: string;
    sourceUrl: string;
    isReferenceFixture: boolean;
    institutionName: string;
    institutionShortName: string;
    institutionSlug: string;
  }>;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export async function apiPost<T>(path: string, payload: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return body;
}

export function formatDisplayDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Effective date pending';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(parsed);
}

const BENCHMARK_LABELS: Record<string, string> = {
  RBI_REPO_DIRECT: 'RBI repo rate (bank uses repo directly)',
  EBLR: 'External Benchmark (EBLR)',
  RLLR: 'Repo Linked (RLLR)',
  TBILL: 'T-Bill Linked',
  MCLR_1Y: '1-Year MCLR',
  MCLR_6M: '6-Month MCLR',
  MCLR_3M: '3-Month MCLR',
  MCLR_1M: '1-Month MCLR',
  MCLR_OVERNIGHT: 'Overnight MCLR',
  BASE_RATE: 'Base Rate',
  BPLR: 'BPLR',
};

const CATEGORY_LABELS: Record<string, string> = {
  home_loan: 'Home Loan',
  car_loan: 'Car & Vehicle Loan',
  personal_loan: 'Personal Loan',
  education_loan: 'Education Loan',
  lap: 'Loan Against Property',
  msme_business: 'Business / MSME Loan',
  fixed_deposit: 'Fixed Deposit',
  senior_citizen_fd: 'Senior Citizen FD',
  savings_account: 'Savings Account',
  recurring_deposit: 'Recurring Deposit',
  special_fd: 'Special Tenure FD',
  rbi_policy: 'RBI Monetary Policy',
  lending_rate: 'Lending Rate',
  deposit_rate: 'Deposit Rate',
};

const INSTITUTION_NAMES: Record<string, string> = {
  rbi: 'Reserve Bank of India',
  sbi: 'State Bank of India',
  'hdfc-bank': 'HDFC Bank',
  'icici-bank': 'ICICI Bank',
  'axis-bank': 'Axis Bank',
  'kotak-mahindra-bank': 'Kotak Mahindra Bank',
  'bank-of-baroda': 'Bank of Baroda',
  'punjab-national-bank': 'Punjab National Bank',
  'canara-bank': 'Canara Bank',
};

export function formatInstitutionName(slug: string | null | undefined): string {
  if (!slug) return '';
  return INSTITUTION_NAMES[slug] ?? slug.replace(/-/g, ' ');
}

export function formatBenchmarkLabel(code: string | null | undefined): string {
  if (!code) return 'Not applicable';
  return BENCHMARK_LABELS[code] ?? code.replace(/_/g, ' ');
}

export function formatCategoryLabel(code: string | null | undefined): string {
  if (!code) return '';
  return CATEGORY_LABELS[code] ?? code.replace(/_/g, ' ');
}

export function formatTimestamp(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return 'Not yet checked';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(parsed);
}
