import type { EvidenceSourceType } from '../../domain/types';

export interface EvidenceValidationInput {
  quotedText: string | null | undefined;
  snapshotExcerpt: string | null | undefined;
  snapshotRetrievalStatus?: string | null;
  expectedRate: number | string;
  sourceType: EvidenceSourceType;
  sourceUrl: string;
}

export interface EvidenceValidationResult {
  valid: boolean;
  reason?: string;
}

function normalizeWhitespace(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

export function validateSourceTypeForUrl(
  sourceType: EvidenceSourceType,
  sourceUrl: string,
): EvidenceValidationResult {
  let host = '';
  let pathname = '';
  try {
    const parsed = new URL(sourceUrl);
    host = parsed.hostname.toLowerCase();
    pathname = parsed.pathname.toLowerCase();
  } catch {
    return { valid: false, reason: 'Invalid source URL.' };
  }

  if (host.includes('bseindia.com') || host.includes('nseindia.com')) {
    if (sourceType !== 'exchange_filing') {
      return {
        valid: false,
        reason: `Exchange URL (${host}) must use sourceType "exchange_filing", not "${sourceType}".`,
      };
    }
    return { valid: true };
  }

  if (pathname.endsWith('.pdf') || sourceUrl.toLowerCase().includes('download=true')) {
    if (sourceType !== 'circular_pdf' && sourceType !== 'exchange_filing') {
      return {
        valid: false,
        reason: `PDF document URL must use sourceType "circular_pdf" or "exchange_filing", not "${sourceType}".`,
      };
    }
    return { valid: true };
  }

  if (
    host.endsWith('.bank.in') ||
    host.includes('hdfcbank.com') ||
    host.includes('icicibank.com') ||
    host.includes('axisbank.com') ||
    host.includes('kotak.com') ||
    host.includes('sbi.co.in') ||
    host.includes('pnbindia.in') ||
    host.includes('canarabank.com') ||
    host.includes('bankofbaroda.in')
  ) {
    if (sourceType === 'press_release' || sourceType === 'media') {
      return {
        valid: false,
        reason: `Bank rate-card URL (${host}) must not be classified as "${sourceType}"; use "rate_card".`,
      };
    }
  }

  return { valid: true };
}

/**
 * Verifies that a financial value can be marked officially_verified:
 * - Source snapshot must have succeeded.
 * - sourceType must match the actual source URL/document type.
 * - quotedText must appear verbatim (normalized whitespace) inside snapshotExcerpt.
 * - quotedText must contain the expected numeric rate.
 */
export function validateQuoteAgainstSnapshot(
  input: EvidenceValidationInput,
): EvidenceValidationResult {
  const typeCheck = validateSourceTypeForUrl(input.sourceType, input.sourceUrl);
  if (!typeCheck.valid) return typeCheck;

  if (input.sourceType === 'media') {
    return {
      valid: false,
      reason: 'Media sources cannot be promoted to officially_verified.',
    };
  }

  if (input.snapshotRetrievalStatus && input.snapshotRetrievalStatus !== 'success') {
    return {
      valid: false,
      reason: 'Cannot verify against a failed or unavailable source snapshot.',
    };
  }

  if (!input.quotedText || !input.snapshotExcerpt) {
    return {
      valid: false,
      reason: 'Both quotedText and stored snapshotExcerpt are required for verification.',
    };
  }

  const normQuote = normalizeWhitespace(input.quotedText);
  const normExcerpt = normalizeWhitespace(input.snapshotExcerpt);

  if (normQuote.length < 8) {
    return { valid: false, reason: 'Quoted text is too short to serve as reproducible evidence.' };
  }

  if (!normExcerpt.includes(normQuote)) {
    return {
      valid: false,
      reason: 'Quoted text does not match the stored source snapshot.',
    };
  }

  const rateNum = Number(input.expectedRate);
  const rateStr2 = Number.isFinite(rateNum) ? rateNum.toFixed(2) : String(input.expectedRate);
  const rateStr1 = Number.isFinite(rateNum) ? String(rateNum) : String(input.expectedRate);

  if (!normQuote.includes(rateStr2) && !normQuote.includes(rateStr1)) {
    return {
      valid: false,
      reason: `Quoted text does not contain the displayed rate (${rateStr2}%).`,
    };
  }

  return { valid: true };
}
