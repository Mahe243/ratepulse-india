import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, ExternalLink, Landmark, PiggyBank } from 'lucide-react';
import { DataStatusBanner } from '../components/DataStatusBanner';
import { StatusBadge } from '../components/StatusBadge';
import {
  apiGet,
  formatBenchmarkLabel,
  formatCategoryLabel,
  formatDisplayDate,
  formatTimestamp,
  type OverviewResponse,
} from '../lib/api';
import { formatBps } from '../../domain/finance';

export function HomePage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastVisitIso, setLastVisitIso] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'RatePulse India: RBI Policy, Bank Rates & Personal Financial Impact';
    try {
      const prev = window.localStorage.getItem('ratepulse_last_visit');
      if (prev) setLastVisitIso(prev);
      window.localStorage.setItem('ratepulse_last_visit', new Date().toISOString());
    } catch {
      // Safe fallback when browser storage is unavailable
    }
    let active = true;
    apiGet<OverviewResponse>('/api/v1/overview')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load overview');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Indian Interest Rate Transmission Tracker
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              What changed, and how does it affect your money?
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Track Reserve Bank of India policy decisions, verify how major banks adjust lending
              benchmarks and deposit rates, and model the impact on your EMI, loan tenure, or FD
              maturity.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/transmission"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Landmark className="h-4 w-4" aria-hidden="true" />
                Transmission Board
              </Link>
              <Link
                to="/calculators/loan"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Calculator className="h-4 w-4" aria-hidden="true" />
                Calculate Loan Impact
              </Link>
              <Link
                to="/calculators/fd"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <PiggyBank className="h-4 w-4" aria-hidden="true" />
                Calculate FD &amp; Savings
              </Link>
            </div>
            {lastVisitIso && (
              <p className="text-xs text-slate-500">
                Welcome back. Last visited {formatDisplayDate(lastVisitIso)}.
              </p>
            )}
          </div>

          {/* Latest RBI Policy Snapshot */}
          <div className="w-full rounded-lg border border-slate-200 bg-slate-50 p-5 lg:max-w-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <Landmark className="h-4 w-4 text-blue-700" aria-hidden="true" />
                Latest RBI Policy
              </span>
              <Link
                to="/rbi-policy"
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Timeline →
              </Link>
            </div>

            {loading ? (
              <p className="mt-4 text-sm text-slate-500">Loading latest RBI policy...</p>
            ) : data?.latestRbiPolicy ? (
              <div className="mt-3 space-y-3">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-xs text-slate-500">Policy Repo Rate</span>
                    <div className="tabular-nums text-3xl font-bold text-slate-900">
                      {Number(data.latestRbiPolicy.repoRate).toFixed(2)}%
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-500">Last Change</span>
                    <div className="tabular-nums text-sm font-semibold text-slate-800">
                      {formatBps(data.latestRbiPolicy.repoDeltaBps)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-slate-200 pt-3 text-xs">
                  <div>
                    <span className="block text-slate-500">SDF</span>
                    <span className="tabular-nums font-semibold text-slate-800">
                      {Number(data.latestRbiPolicy.sdfRate).toFixed(2)}%
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500">MSF</span>
                    <span className="tabular-nums font-semibold text-slate-800">
                      {Number(data.latestRbiPolicy.msfRate).toFixed(2)}%
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500">Bank Rate</span>
                    <span className="tabular-nums font-semibold text-slate-800">
                      {Number(data.latestRbiPolicy.bankRate).toFixed(2)}%
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs text-slate-600">
                  <span>Announced {formatDisplayDate(data.latestRbiPolicy.announcementDate)}</span>
                  <a
                    href={data.latestRbiPolicy.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                  >
                    RBI Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
                <StatusBadge
                  status={data.latestRbiPolicy.verificationStatus}
                  isFixture={data.latestRbiPolicy.isReferenceFixture}
                />
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-600">
                No verified RBI policy record loaded yet. Last attempted check:{' '}
                <span className="font-medium">
                  {formatTimestamp(data?.dataStatus?.lastAttemptedAt)}
                </span>
                .
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <DataStatusBanner statusSummary={data?.dataStatus} />
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Recent Announcements */}
      <section aria-labelledby="recent-announcements-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="recent-announcements-heading" className="text-lg font-bold text-slate-900">
              Recent Rate Announcements
            </h2>
            <p className="text-sm text-slate-600">
              Official disclosures and monitored media reports, clearly separated by verification
              status.
            </p>
          </div>
          <Link
            to="/bank-rates"
            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline"
          >
            All Bank Rates <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {!loading && (!data?.recentAnnouncements || data.recentAnnouncements.length === 0) ? (
          <DataStatusBanner statusSummary={data?.dataStatus} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data?.recentAnnouncements.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {item.institutionName ?? 'Monitored Institution'}
                    </span>
                    <StatusBadge
                      status={item.verificationStatus}
                      isFixture={item.isReferenceFixture}
                    />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    <Link to={`/announcements/${item.slug}`} className="hover:text-blue-700">
                      {item.title}
                    </Link>
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span>Announced: {formatDisplayDate(item.announcementDate)}</span>
                    <span>•</span>
                    <span>Effective: {formatDisplayDate(item.effectiveDate)}</span>
                    {item.deltaBps !== null && (
                      <>
                        <span>•</span>
                        <span className="tabular-nums font-semibold text-slate-900">
                          {formatBps(item.deltaBps)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <Link
                    to={`/announcements/${item.slug}`}
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    View impact &amp; details →
                  </Link>
                  {item.canonicalUrl && (
                    <a
                      href={item.canonicalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
                    >
                      Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Two-Column Lending & Deposit Snapshot */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Lending Rate Updates</h2>
            <Link to="/bank-rates" className="text-xs font-semibold text-blue-700 hover:underline">
              Compare all →
            </Link>
          </div>
          {!data?.recentLendingUpdates?.length ? (
            <p className="text-sm text-slate-600">
              No verified bank lending rate records ingested yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentLendingUpdates.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{row.institutionName}</p>
                    <p className="text-xs text-slate-600">
                      {formatCategoryLabel(row.loanCategory)} •{' '}
                      {formatBenchmarkLabel(row.benchmarkType)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular-nums text-sm font-bold text-slate-900">
                      {row.effectiveRateMin !== null && row.effectiveRateMax !== null
                        ? `${Number(row.effectiveRateMin).toFixed(2)}% to ${Number(row.effectiveRateMax).toFixed(2)}%`
                        : `${Number(row.benchmarkRate).toFixed(2)}% (Benchmark)`}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Eff. {formatDisplayDate(row.effectiveDate)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Deposit Rate Updates</h2>
            <Link to="/deposits" className="text-xs font-semibold text-blue-700 hover:underline">
              Compare all →
            </Link>
          </div>
          {!data?.recentDepositUpdates?.length ? (
            <p className="text-sm text-slate-600">
              No verified bank deposit rate records ingested yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentDepositUpdates.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{row.institutionName}</p>
                    <p className="text-xs text-slate-600">
                      {row.tenureLabel} • {row.depositCategory.replace('_', ' ')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular-nums text-sm font-bold text-slate-900">
                      {Number(row.generalRate).toFixed(2)}%
                      {row.seniorRate ? ` / ${Number(row.seniorRate).toFixed(2)}% Sr.` : ''}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Eff. {formatDisplayDate(row.effectiveDate)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
