import type { VerificationStatus } from '../../domain/types';
import { rateDeltaToBps } from '../../domain/finance';

export interface InstitutionAliasRecord {
  institutionId: string;
  institutionSlug: string;
  institutionName: string;
  alias: string;
}

export type SourceTrustType = 'official_rbi' | 'official_bank' | 'exchange_disclosure' | 'financial_news';

export interface ExtractedRateEvent {
  isRelevant: boolean;
  institutionId: string | null;
  institutionSlug: string | null;
  category: 'rbi_policy' | 'lending_rate' | 'deposit_rate';
  productCategory: string;
  benchmarkType: string | null;
  previousRate: number | null;
  revisedRate: number | null;
  deltaBps: number | null;
  verificationStatus: VerificationStatus;
  customerImplication: string;
}

const RATE_ACTION_KEYWORDS = [
  'repo rate',
  'monetary policy',
  'mpc',
  'mclr',
  'eblr',
  'rllr',
  'bank rate',
  'sdf rate',
  'msf rate',
  'fixed deposit',
  'fd rate',
  'fd rates',
  'term deposit',
  'savings account rate',
  'savings rate',
  'lending rate',
  'home loan rate',
  'car loan rate',
  'revises interest rate',
  'hikes interest rate',
  'cuts interest rate',
  'slashed',
  'basis points',
  'bps',
];

const EXCLUSION_PATTERNS = [
  'weekly statistical supplement',
  'gold loan',
  'sovereign gold bond',
  'auction of state government securities',
  'treasury bills',
  'mutual fund',
  'stock market',
  'nifty',
  'sensex',
  'ipo',
  'loan growth to ease',
  'credit demand',
  'consumer court',
  'ncdrc',
  'nclt',
  'ebitda',
  'quarterly profit',
  'fitch',
  'iifl capital',
  'directions under section 35',
  'non-resident investment in debt',
  'consumer panel',
  'land dispute',
  'equity investments',
  'gold returns',
  'mutual fund portfolio',
  'fintech companies',
];

export function matchInstitution(
  text: string,
  aliases: InstitutionAliasRecord[],
): InstitutionAliasRecord | null {
  const sorted = [...aliases].sort((a, b) => b.alias.length - a.alias.length);
  for (const entry of sorted) {
    const escaped = entry.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(text)) {
      return entry;
    }
  }
  return null;
}

export function extractRateNumbers(text: string): {
  previousRate: number | null;
  revisedRate: number | null;
  deltaBps: number | null;
} {
  let previousRate: number | null = null;
  let revisedRate: number | null = null;
  let deltaBps: number | null = null;

  const fromToMatch =
    /from\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:%|per\s*cent)\s+to\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:%|per\s*cent)/i.exec(
      text,
    );
  if (fromToMatch?.[1] && fromToMatch?.[2]) {
    previousRate = Number.parseFloat(fromToMatch[1]);
    revisedRate = Number.parseFloat(fromToMatch[2]);
    deltaBps = rateDeltaToBps(previousRate, revisedRate);
  } else {
    const singleMatch = /(?:at|to)\s+(\d{1,2}\.\d{1,3})\s*(?:%|per\s*cent)/i.exec(text);
    if (singleMatch?.[1]) {
      revisedRate = Number.parseFloat(singleMatch[1]);
    }
  }

  if (deltaBps === null) {
    const bpsMatch =
      /(cut|reduce|slash|lower|hike|increase|raise|unchanged)[\s\S]{0,30}?(\d{1,3})\s*(?:bps|basis points)/i.exec(
        text,
      );
    if (bpsMatch?.[1] && bpsMatch?.[2]) {
      const magnitude = Number.parseInt(bpsMatch[2], 10);
      const verb = bpsMatch[1].toLowerCase();
      deltaBps = ['cut', 'reduce', 'slash', 'lower'].includes(verb) ? -magnitude : magnitude;
    }
  }

  return { previousRate, revisedRate, deltaBps };
}

/**
 * Deterministically classifies and extracts structured rate metadata from a feed item.
 * Filters out unrelated macro/equity/gold commentary and never promotes media articles to officially_verified.
 */
export function extractRateEvent(
  title: string,
  description: string,
  sourceType: SourceTrustType,
  aliases: InstitutionAliasRecord[],
): ExtractedRateEvent {
  const combined = `${title} ${description}`;
  const lower = combined.toLowerCase();

  const isExcluded = EXCLUSION_PATTERNS.some((ex) => lower.includes(ex));
  const hasRateKeyword = RATE_ACTION_KEYWORDS.some((kw) => lower.includes(kw));
  const matchedInst = matchInstitution(combined, aliases);

  // For media stories, require BOTH a rate action keyword AND either a matched institution or RBI/MPC mention
  const isRbiTopic =
    lower.includes('repo rate') ||
    lower.includes('monetary policy') ||
    lower.includes('mpc') ||
    lower.includes('bank rate') ||
    lower.includes('liquidity adjustment facility');

  const isRelevant = !isExcluded && hasRateKeyword && (matchedInst !== null || isRbiTopic);

  let category: 'rbi_policy' | 'lending_rate' | 'deposit_rate' = 'lending_rate';
  let productCategory = 'general_rate';
  let benchmarkType: string | null = null;

  if (isRbiTopic || matchedInst?.institutionSlug === 'rbi') {
    category = 'rbi_policy';
    productCategory = 'policy_rate';
  } else if (
    lower.includes('fixed deposit') ||
    lower.includes('fd rate') ||
    lower.includes('term deposit') ||
    lower.includes('savings account')
  ) {
    category = 'deposit_rate';
    productCategory = lower.includes('savings') ? 'savings_account' : 'fixed_deposit';
  } else {
    category = 'lending_rate';
    if (lower.includes('home loan')) productCategory = 'home_loan';
    else if (lower.includes('car loan')) productCategory = 'car_loan';
    else if (lower.includes('personal loan')) productCategory = 'personal_loan';
  }

  if (lower.includes('eblr')) benchmarkType = 'EBLR';
  else if (lower.includes('rllr')) benchmarkType = 'RLLR';
  else if (lower.includes('mclr')) benchmarkType = 'MCLR_1Y';
  else if (lower.includes('base rate')) benchmarkType = 'BASE_RATE';

  const { previousRate, revisedRate, deltaBps } = extractRateNumbers(combined);

  let verificationStatus: VerificationStatus = 'awaiting_verification';
  if (sourceType === 'financial_news') {
    verificationStatus = 'reported_by_media';
  } else if (sourceType === 'official_rbi' || sourceType === 'official_bank') {
    verificationStatus =
      revisedRate !== null || deltaBps !== null ? 'officially_verified' : 'awaiting_verification';
  }

  let customerImplication = '';
  if (category === 'rbi_policy') {
    customerImplication =
      'RBI policy changes influence external benchmarks (EBLR/RLLR) on each bank’s next scheduled reset, while MCLR and FD rates adjust separately.';
  } else if (category === 'deposit_rate') {
    customerImplication =
      'Revised FD rates typically apply only to new deposits and renewals; existing locked-in FDs continue at their contracted rate until maturity.';
  } else {
    customerImplication =
      'Borrowers on the affected benchmark see changes on their next reset date; final borrower rates also depend on contractual spread.';
  }

  return {
    isRelevant,
    institutionId: matchedInst?.institutionId ?? null,
    institutionSlug: matchedInst?.institutionSlug ?? null,
    category,
    productCategory,
    benchmarkType,
    previousRate,
    revisedRate,
    deltaBps,
    verificationStatus,
    customerImplication,
  };
}
