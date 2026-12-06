import { rateDeltaToBps } from '../../domain/finance';

export interface ParsedRbiNotification {
  isPolicyRateEvent: boolean;
  kind: 'laf_rates' | 'bank_rate' | 'mpc_statement' | 'other';
  repoRate: number | null;
  previousRepoRate: number | null;
  repoDeltaBps: number | null;
  sdfRate: number | null;
  msfRate: number | null;
  bankRate: number | null;
  previousBankRate: number | null;
  announcementDate: string | null;
  effectiveDate: string | null;
  mpcStance: string | null;
  uncertain: boolean;
  uncertaintyReason: string | null;
  cleanSummary: string;
}

const MONTHS: Record<string, string> = {
  january: '01',
  jan: '01',
  february: '02',
  feb: '02',
  march: '03',
  mar: '03',
  april: '04',
  apr: '04',
  may: '05',
  june: '06',
  jun: '06',
  july: '07',
  jul: '07',
  august: '08',
  aug: '08',
  september: '09',
  sep: '09',
  sept: '09',
  october: '10',
  oct: '10',
  november: '11',
  nov: '11',
  december: '12',
  dec: '12',
};

export function parseMonthDayYear(text: string): string | null {
  const m =
    /\b(January|Jan|February|Feb|March|Mar|April|Apr|May|June|Jun|July|Jul|August|Aug|September|Sept|Sep|October|Oct|November|Nov|December|Dec)\s+(\d{1,2}),?\s+(\d{4})\b/i.exec(
      text,
    );
  if (!m?.[1] || !m?.[2] || !m?.[3]) return null;
  const month = MONTHS[m[1].toLowerCase()];
  if (!month) return null;
  const day = m[2].padStart(2, '0');
  return `${m[3]}-${month}-${day}`;
}

export function extractRbiMainText(html: string): string {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');

  const rbiRefIdx = withoutScripts.search(/RBI\/20\d{2}-\d{2}\/\d+/);
  const mpcIdx = withoutScripts.search(/Monetary Policy Decisions|Monetary Policy Statement/i);
  const startIdx = rbiRefIdx !== -1 ? rbiRefIdx : mpcIdx !== -1 ? mpcIdx : 0;

  const slice = startIdx > 0 ? withoutScripts.slice(startIdx, startIdx + 6000) : withoutScripts.slice(0, 8000);

  return slice
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildReadableRbiSummary(opts: {
  repoRate: number | null;
  previousRepoRate: number | null;
  repoDeltaBps: number | null;
  sdfRate: number | null;
  msfRate: number | null;
  bankRate: number | null;
  mpcStance: string | null;
  announcementDate: string | null;
  effectiveDate: string | null;
}): string {
  const parts: string[] = [];
  if (opts.repoRate !== null) {
    const dir =
      opts.repoDeltaBps !== null && opts.repoDeltaBps > 0
        ? `increased by ${opts.repoDeltaBps} bps`
        : opts.repoDeltaBps !== null && opts.repoDeltaBps < 0
          ? `reduced by ${Math.abs(opts.repoDeltaBps)} bps`
          : 'kept unchanged';
    const fromPart =
      opts.previousRepoRate !== null ? ` from ${opts.previousRepoRate.toFixed(2)}%` : '';
    parts.push(
      `The RBI Monetary Policy Committee (MPC) ${dir} the policy repo rate${fromPart} to ${opts.repoRate.toFixed(2)}%.`,
    );
  }
  const adj: string[] = [];
  if (opts.sdfRate !== null) adj.push(`SDF rate: ${opts.sdfRate.toFixed(2)}%`);
  if (opts.msfRate !== null) adj.push(`MSF rate: ${opts.msfRate.toFixed(2)}%`);
  if (opts.bankRate !== null) adj.push(`Bank Rate: ${opts.bankRate.toFixed(2)}%`);
  if (adj.length > 0) parts.push(`Adjusted corridor rates: ${adj.join(', ')}.`);
  if (opts.mpcStance) parts.push(`Policy stance: ${opts.mpcStance}.`);
  if (opts.effectiveDate) parts.push(`Effective from ${opts.effectiveDate}.`);
  return parts.join(' ').trim();
}

/**
 * Parses official RBI Notification / Press Release HTML for Repo, SDF, MSF, Bank Rate,
 * announcement date, and effective date (including "with immediate effect").
 * Never defaults a missing MPC stance to "Neutral".
 */
export function parseRbiNotificationHtml(
  title: string,
  html: string,
  fallbackPubDate?: string,
): ParsedRbiNotification {
  const lowerTitle = title.toLowerCase();
  const isLaf = lowerTitle.includes('liquidity adjustment facility') && lowerTitle.includes('rate');
  const isBankRate = lowerTitle.includes('bank rate');
  const isMpc =
    lowerTitle.includes('monetary policy statement') ||
    lowerTitle.includes('monetary policy committee');

  if (!isLaf && !isBankRate && !isMpc) {
    return {
      isPolicyRateEvent: false,
      kind: 'other',
      repoRate: null,
      previousRepoRate: null,
      repoDeltaBps: null,
      sdfRate: null,
      msfRate: null,
      bankRate: null,
      previousBankRate: null,
      announcementDate: null,
      effectiveDate: null,
      mpcStance: null,
      uncertain: false,
      uncertaintyReason: null,
      cleanSummary: '',
    };
  }

  const text = extractRbiMainText(html);
  const announcementDate =
    parseMonthDayYear(text) ??
    (fallbackPubDate ? new Date(fallbackPubDate).toISOString().slice(0, 10) : null);

  let effectiveDate: string | null = null;
  if (/with immediate effect/i.test(text) || isMpc) {
    effectiveDate = announcementDate;
  } else {
    const effMatch = /(?:with effect from|effective from)\s+([A-Za-z]+\s+\d{1,2},?\s+\d{4})/i.exec(
      text,
    );
    if (effMatch?.[1]) {
      effectiveDate = parseMonthDayYear(effMatch[1]);
    }
  }

  let repoRate: number | null = null;
  let previousRepoRate: number | null = null;
  let repoDeltaBps: number | null = null;
  let sdfRate: number | null = null;
  let msfRate: number | null = null;
  let bankRate: number | null = null;
  let previousBankRate: number | null = null;

  const repoFromTo =
    /policy repo rate[\s\S]{0,120}?from\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)\s+to\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)/i.exec(
      text,
    );
  if (repoFromTo?.[1] && repoFromTo?.[2]) {
    previousRepoRate = Number.parseFloat(repoFromTo[1]);
    repoRate = Number.parseFloat(repoFromTo[2]);
    repoDeltaBps = rateDeltaToBps(previousRepoRate, repoRate);
  } else {
    const repoBpsTo =
      /policy repo rate[\s\S]{0,120}?(increase|raise|hike|reduce|cut|lower)[\s\S]{0,80}?by\s+(\d{1,3})\s*(?:bps|basis points)[\s\S]{0,40}?to\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)/i.exec(
        text,
      );
    if (repoBpsTo?.[1] && repoBpsTo?.[2] && repoBpsTo?.[3]) {
      const mag = Number.parseInt(repoBpsTo[2], 10);
      const isCut = ['reduce', 'cut', 'lower'].includes(repoBpsTo[1].toLowerCase());
      repoDeltaBps = isCut ? -mag : mag;
      repoRate = Number.parseFloat(repoBpsTo[3]);
      previousRepoRate = Number((repoRate - repoDeltaBps / 100).toFixed(3));
    } else {
      const repoUnchanged =
        /policy repo rate[\s\S]{0,100}?(?:unchanged\s+at|to|at)\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)/i.exec(
          text,
        );
      if (repoUnchanged?.[1]) {
        repoRate = Number.parseFloat(repoUnchanged[1]);
        if (/unchanged/i.test(repoUnchanged[0])) repoDeltaBps = 0;
        else if (/reduce|cut|lower/i.test(text.slice(Math.max(0, (repoUnchanged.index ?? 0) - 40), (repoUnchanged.index ?? 0) + 20))) {
          repoDeltaBps = -25; // fallback only if delta not stated; better left null if unknown
          repoDeltaBps = null;
        }
      }
    }
  }

  const sdfMsfPair =
    /standing deposit facility\s*\(SDF\)\s*rate\s+and\s+marginal standing facility\s*\(MSF\)\s*rate[\s\S]{0,80}?(?:to|at)\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)\s+and\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)/i.exec(
      text,
    );
  if (sdfMsfPair?.[1] && sdfMsfPair?.[2]) {
    sdfRate = Number.parseFloat(sdfMsfPair[1]);
    msfRate = Number.parseFloat(sdfMsfPair[2]);
  } else {
    const sdfSingle =
      /standing deposit facility\s*\(SDF\)\s*rate[\s\S]{0,60}?(?:to|at)\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)/i.exec(
        text,
      );
    if (sdfSingle?.[1]) sdfRate = Number.parseFloat(sdfSingle[1]);

    const msfSingle =
      /marginal standing facility\s*\(MSF\)\s*rate[\s\S]{0,60}?(?:to|at)\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)/i.exec(
        text,
      );
    if (msfSingle?.[1]) msfRate = Number.parseFloat(msfSingle[1]);
  }

  const bankFromTo =
    /Bank Rate[\s\S]{0,80}?from\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)\s+to\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)/i.exec(
      text,
    );
  if (bankFromTo?.[1] && bankFromTo?.[2]) {
    previousBankRate = Number.parseFloat(bankFromTo[1]);
    bankRate = Number.parseFloat(bankFromTo[2]);
  } else {
    const bankAt = /Bank Rate\s+(?:at|to)\s+(\d{1,2}(?:\.\d{1,3})?)\s*(?:per\s*cent|%)/i.exec(text);
    if (bankAt?.[1]) bankRate = Number.parseFloat(bankAt[1]);
  }

  // Extract stance ONLY when explicitly stated in the MPC resolution
  let mpcStance: string | null = null;
  if (/calibrated tightening/i.test(text)) mpcStance = 'Calibrated tightening';
  else if (/remain\s+neutral|stance\s+(?:as|to|of)\s+neutral/i.test(text)) mpcStance = 'Neutral';
  else if (/stance\s+(?:as|to|of)\s+accommodative|remain\s+accommodative/i.test(text))
    mpcStance = 'Accommodative';
  else if (/withdrawal of accommodation/i.test(text)) mpcStance = 'Withdrawal of accommodation';

  const kind = isLaf ? 'laf_rates' : isBankRate ? 'bank_rate' : 'mpc_statement';

  let uncertain = false;
  let uncertaintyReason: string | null = null;
  if ((isLaf || isMpc) && repoRate === null) {
    uncertain = true;
    uncertaintyReason = 'Detected LAF/MPC notification but could not extract policy repo rate.';
  } else if (isBankRate && bankRate === null) {
    uncertain = true;
    uncertaintyReason = 'Detected Bank Rate notification but could not extract revised Bank Rate.';
  } else if (!announcementDate || !effectiveDate) {
    uncertain = true;
    uncertaintyReason = 'Missing announcement date or effective date in RBI notification.';
  }

  const cleanSummary =
    buildReadableRbiSummary({
      repoRate,
      previousRepoRate,
      repoDeltaBps,
      sdfRate,
      msfRate,
      bankRate,
      mpcStance,
      announcementDate,
      effectiveDate,
    }) || text.slice(0, 400);

  return {
    isPolicyRateEvent: true,
    kind,
    repoRate,
    previousRepoRate,
    repoDeltaBps,
    sdfRate,
    msfRate,
    bankRate,
    previousBankRate,
    announcementDate,
    effectiveDate,
    mpcStance,
    uncertain,
    uncertaintyReason,
    cleanSummary,
  };
}
