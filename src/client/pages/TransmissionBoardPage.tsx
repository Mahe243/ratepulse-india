import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { formatBps } from '../../domain/finance';
import type { DataStatusSummary } from '../../domain/types';
import {
  apiGet,
  formatBenchmarkLabel,
  formatDisplayDate,
  type RbiPolicyEventItem,
} from '../lib/api';

interface TransmissionRow {
  institutionSlug: string;
  institutionName: string;
  institutionShortName: string;
  benchmarkType: string | null;
  previousRate: string | null;
  revisedRate: string | null;
  deltaBps: number | null;
  effectiveDate: string | null;
  daysSinceRbi: number | null;
  rowStatus: DataStatusSummary;
  sourceUrl: string;
}

interface TransmissionResponse {
  rbiEvent: RbiPolicyEventItem | null;
  passedCount: number;
  totalBanks: number;
  rows: TransmissionRow[];
}

export function TransmissionBoardPage() {
  const [data, setData] = useState<TransmissionResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'RBI-to-Bank Transmission Board | RatePulse India';
    apiGet<TransmissionResponse>('/api/v1/transmission')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          RBI-to-Bank Rate Transmission Board
        </h1>
        <p className="max-w-3xl text-sm text-slate-600">
          Track which monitored Indian banks have passed on the latest RBI policy rate change, when
          it took effect, and what it does to your EMI.
        </p>
      </header>

      {data?.rbiEvent && (
        <section className="rounded-xl border border-blue-200 bg-blue-50/50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-800">
                Latest RBI Decision ({formatDisplayDate(data.rbiEvent.announcementDate)})
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {data.passedCount} of {data.totalBanks} banks have passed on the{' '}
                {formatDisplayDate(data.rbiEvent.announcementDate)}{' '}
                {data.rbiEvent.repoDeltaBps > 0 ? 'increase' : 'decision'}.
              </p>
              <p className="mt-0.5 text-xs text-slate-700">
                Policy Repo Rate: {Number(data.rbiEvent.repoRate).toFixed(2)}% (
                {formatBps(data.rbiEvent.repoDeltaBps)}) • Stance: {data.rbiEvent.mpcStance}
              </p>
            </div>
            <Link
              to="/rbi-policy"
              className="text-xs font-semibold text-blue-800 hover:underline"
            >
              Full RBI Timeline →
            </Link>
          </div>
        </section>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading transmission board...</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                RBI to bank interest rate transmission status across monitored institutions
              </caption>
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">Bank</th>
                  <th scope="col" className="px-4 py-3">Benchmark</th>
                  <th scope="col" className="px-4 py-3">Previous → Revised</th>
                  <th scope="col" className="px-4 py-3">Effective</th>
                  <th scope="col" className="px-4 py-3">Status &amp; Source</th>
                  <th scope="col" className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.rows.map((row) => (
                  <tr key={row.institutionSlug} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      <Link
                        to={`/banks/${row.institutionSlug}`}
                        className="text-blue-800 hover:underline"
                      >
                        {row.institutionName}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {formatBenchmarkLabel(row.benchmarkType)}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums">
                      {row.revisedRate ? (
                        <div>
                          <span className="font-bold text-slate-900">
                            {row.previousRate
                              ? `${Number(row.previousRate).toFixed(2)}% → `
                              : ''}
                            {Number(row.revisedRate).toFixed(2)}%
                          </span>
                          {row.deltaBps !== null && (
                            <span className="ml-1.5 text-xs font-semibold text-slate-600">
                              ({formatBps(row.deltaBps)})
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-xs text-slate-600">
                      {row.effectiveDate ? (
                        <div>
                          {row.rowStatus.status === 'RATE_CHANGED' ? (
                            <>
                              <div>{formatDisplayDate(row.effectiveDate)}</div>
                              {row.daysSinceRbi !== null && (
                                <div className="text-[11px] text-slate-500">
                                  {row.daysSinceRbi}d after RBI decision
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="text-slate-600">
                              Not yet revised · Last changed {formatDisplayDate(row.effectiveDate)}
                            </div>
                          )}
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="font-medium text-slate-800">{row.rowStatus.message}</div>
                      {row.rowStatus.status !== 'NO_DATA_YET' && (
                        <a
                          href={row.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-blue-700 hover:underline"
                        >
                          Source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {row.rowStatus.status !== 'NO_DATA_YET' ? (
                        <Link
                          to={`/calculators/loan?bank=${row.institutionSlug}${
                            row.benchmarkType ? `&benchmark=${row.benchmarkType}` : ''
                          }${row.revisedRate ? `&rate=${Number(row.revisedRate).toFixed(2)}` : ''}`}
                          className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                        >
                          See my EMI <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
