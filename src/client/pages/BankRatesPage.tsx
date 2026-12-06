import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Info } from 'lucide-react';
import { DataStatusBanner } from '../components/DataStatusBanner';
import { StatusBadge } from '../components/StatusBadge';
import { resolveLendingRangeDisplay } from '../../domain/finance';
import type { DataStatusSummary } from '../../domain/types';
import {
  apiGet,
  formatBenchmarkLabel,
  formatCategoryLabel,
  formatDisplayDate,
  type BorrowerReportItem,
  type InstitutionItem,
  type LendingRateItem,
} from '../lib/api';

interface LendingResponse {
  dataStatus: DataStatusSummary;
  rates: LendingRateItem[];
}

export function BankRatesPage() {
  const [institutions, setInstitutions] = useState<InstitutionItem[]>([]);
  const [ratesData, setRatesData] = useState<LendingResponse | null>(null);
  const [reports, setReports] = useState<BorrowerReportItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [institutionSlug, setInstitutionSlug] = useState('');
  const [loanCategory, setLoanCategory] = useState('');
  const [benchmarkType, setBenchmarkType] = useState('');
  const [verificationStatus, setVerificationStatus] = useState('');

  useEffect(() => {
    document.title = 'Bank Lending Rate Tracker | RatePulse India';
    apiGet<{ institutions: InstitutionItem[] }>('/api/v1/institutions').then((res) =>
      setInstitutions(res.institutions.filter((i) => i.category !== 'central_bank')),
    );
    apiGet<{ reports: BorrowerReportItem[] }>('/api/v1/reports').then((res) =>
      setReports(res.reports),
    );
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (institutionSlug) params.set('institutionSlug', institutionSlug);
    if (loanCategory) params.set('loanCategory', loanCategory);
    if (benchmarkType) params.set('benchmarkType', benchmarkType);
    if (verificationStatus) params.set('verificationStatus', verificationStatus);

    apiGet<LendingResponse>(`/api/v1/rates/lending?${params.toString()}`)
      .then(setRatesData)
      .finally(() => setLoading(false));
  }, [institutionSlug, loanCategory, benchmarkType, verificationStatus]);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Bank Lending Rate Tracker
        </h1>
        <p className="max-w-3xl text-sm text-slate-600">
          Compare published lending benchmarks (EBLR, RLLR, MCLR) and indicative retail rate ranges.
          A bank&apos;s published benchmark is not your final interest rate; individual rates depend on
          contractual spread, credit score, and reset schedule.
        </p>
      </header>

      {/* Filters */}
      <section aria-label="Filter lending rates" className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-medium text-slate-700">
            Bank
            <select
              value={institutionSlug}
              onChange={(e) => setInstitutionSlug(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">All Monitored Banks</option>
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.slug}>
                  {inst.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-700">
            Loan Category
            <select
              value={loanCategory}
              onChange={(e) => setLoanCategory(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">All Loan Types</option>
              <option value="home_loan">Home Loan</option>
              <option value="car_loan">Car &amp; Vehicle Loan</option>
              <option value="personal_loan">Personal Loan</option>
              <option value="education_loan">Education Loan</option>
              <option value="lap">Loan Against Property</option>
              <option value="msme_business">Business / MSME Loan</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-700">
            Benchmark
            <select
              value={benchmarkType}
              onChange={(e) => setBenchmarkType(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">All Benchmarks</option>
              <option value="EBLR">EBLR (External Benchmark)</option>
              <option value="RLLR">RLLR (Repo Linked)</option>
              <option value="MCLR_1Y">1-Year MCLR</option>
              <option value="MCLR_6M">6-Month MCLR</option>
              <option value="BASE_RATE">Base Rate (Legacy)</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-700">
            Verification Status
            <select
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">All Statuses</option>
              <option value="officially_verified">Officially Verified</option>
              <option value="reported_by_media">Reported by Media</option>
              <option value="awaiting_verification">Awaiting Verification</option>
            </select>
          </label>
        </div>
      </section>

      {ratesData?.dataStatus && <DataStatusBanner statusSummary={ratesData.dataStatus} />}

      {/* Lending Rates Table / Mobile Cards */}
      {loading ? (
        <p className="text-sm text-slate-500">Loading bank lending rates...</p>
      ) : !ratesData?.rates?.length ? (
        <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
          No verified lending rate records match the selected filters yet.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Bank &amp; Product</th>
                  <th className="px-4 py-3">Benchmark</th>
                  <th className="px-4 py-3">Spread</th>
                  <th className="px-4 py-3">Effective Range</th>
                  <th className="px-4 py-3">Effective Date</th>
                  <th className="px-4 py-3">Status &amp; Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ratesData.rates.map((r) => {
                  const range = resolveLendingRangeDisplay({
                    benchmarkRate: Number(r.benchmarkRate),
                    spreadMin: r.spreadMin !== null ? Number(r.spreadMin) : null,
                    spreadMax: r.spreadMax !== null ? Number(r.spreadMax) : null,
                    effectiveRateMin:
                      r.effectiveRateMin !== null ? Number(r.effectiveRateMin) : null,
                    effectiveRateMax:
                      r.effectiveRateMax !== null ? Number(r.effectiveRateMax) : null,
                  });
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{r.institutionName}</div>
                        <div className="text-xs text-slate-600">
                          {formatCategoryLabel(r.loanCategory)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        <span className="font-medium text-slate-900">
                          {formatBenchmarkLabel(r.benchmarkType)}
                        </span>
                        {r.rowStatus && (r.rowStatus.status === 'EXPIRED' || r.rowStatus.status === 'SOURCE_STALE') ? (
                          <div className="mt-1 text-xs font-medium text-amber-800">
                            {r.rowStatus.message}
                          </div>
                        ) : (
                          <div className="text-xs text-slate-600">
                            {Number(r.benchmarkRate).toFixed(2)}%
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <span className={range.spreadAvailable ? 'tabular-nums' : 'text-slate-500'}>
                          {range.spreadLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {r.rowStatus && (r.rowStatus.status === 'EXPIRED' || r.rowStatus.status === 'SOURCE_STALE') ? (
                          <span className="inline-block rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
                            Hidden ({r.rowStatus.status === 'EXPIRED' ? 'Expired' : 'Stale'})
                          </span>
                        ) : (
                          <span
                            className={
                              range.effectiveRangeAvailable
                                ? 'tabular-nums font-bold text-slate-900'
                                : 'text-xs text-slate-600'
                            }
                          >
                            {range.effectiveRangeLabel}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-xs text-slate-600">
                        {formatDisplayDate(r.effectiveDate)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1.5">
                          <StatusBadge
                            status={r.verificationStatus}
                            isFixture={r.isReferenceFixture}
                          />
                          <a
                            href={r.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                          >
                            Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Separate Common Region for Community Borrower Reports */}
      <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Community Borrower Reports (Unverified)
            </h2>
            <p className="text-xs text-slate-600">
              Submitted anonymously by borrowers. Kept strictly separate from official bank
              disclosures until verified.
            </p>
          </div>
          <Link
            to="/report"
            className="inline-flex min-h-[40px] items-center rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Report a Rate Change
          </Link>
        </div>

        {reports.length === 0 ? (
          <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>No community-submitted rate revisions yet.</span>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {reports.map((rep) => (
              <div key={rep.id} className="rounded-lg border border-blue-200 bg-white p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{rep.institutionName}</span>
                  <StatusBadge status={rep.status} />
                </div>
                <p className="mt-1 text-xs capitalize text-slate-600">
                  {rep.productCategory.replace(/_/g, ' ')}
                  {rep.benchmarkType ? ` • ${rep.benchmarkType}` : ''}
                </p>
                <p className="mt-2 tabular-nums text-sm font-medium text-slate-900">
                  {Number(rep.previousRate).toFixed(2)}% → {Number(rep.revisedRate).toFixed(2)}%
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    (Eff. {formatDisplayDate(rep.effectiveDate)})
                  </span>
                </p>
                {rep.notes && <p className="mt-1.5 text-xs text-slate-600">{rep.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
