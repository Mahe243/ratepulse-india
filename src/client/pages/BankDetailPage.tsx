import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { DataStatusBanner } from '../components/DataStatusBanner';
import { StatusBadge } from '../components/StatusBadge';
import { formatBps } from '../../domain/finance';
import type { DataStatusSummary } from '../../domain/types';
import {
  apiGet,
  formatBenchmarkLabel,
  formatCategoryLabel,
  formatDisplayDate,
  formatTimestamp,
  type InstitutionItem,
} from '../lib/api';

interface BankDetailResponse {
  institution: InstitutionItem;
  lendingStatus: DataStatusSummary;
  depositStatus: DataStatusSummary;
  lendingRates: Array<{
    id: string;
    loanCategory: string;
    benchmarkType: string;
    benchmarkRate: string;
    effectiveDate: string;
    verificationStatus: string;
    sourceUrl: string;
    sourceEvidence: string | null;
    lastCheckedAt: string | null;
  }>;
  depositRates: Array<{
    id: string;
    depositCategory: string;
    tenureLabel: string;
    generalRate: string;
    seniorRate: string | null;
    effectiveDate: string;
    verificationStatus: string;
    sourceUrl: string;
    lastCheckedAt: string | null;
  }>;
  history: Array<{
    id: string;
    label: string;
    previousRate: string | null;
    revisedRate: string;
    deltaBps: number | null;
    effectiveDate: string;
    sourceUrl: string;
  }>;
}

export function BankDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<BankDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    apiGet<BankDetailResponse>(`/api/v1/banks/${slug}`)
      .then((res) => {
        setData(res);
        document.title = `${res.institution.name} Rates & Status | RatePulse India`;
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Bank not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <p className="text-sm text-slate-500">Loading bank profile...</p>;
  if (error || !data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-sm text-rose-700">{error ?? 'Bank not found.'}</p>
        <Link to="/transmission" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-blue-700">
          <ArrowLeft className="h-4 w-4" /> Back to Transmission Board
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/transmission"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Transmission Board
      </Link>

      <header className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{data.institution.name}</h1>
            <p className="text-xs text-slate-600">{formatCategoryLabel(data.institution.category)}</p>
          </div>
          <a
            href={data.institution.ratesPageUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Official Rate Card <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Lending Benchmarks</h2>
          <DataStatusBanner statusSummary={data.lendingStatus} />
          {data.lendingRates.map((r) => (
            <div key={r.id} className="rounded-lg border border-slate-100 bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  {formatBenchmarkLabel(r.benchmarkType)}
                </span>
                <StatusBadge status={r.verificationStatus} />
              </div>
              <p className="mt-1 tabular-nums text-lg font-bold text-slate-900">
                {Number(r.benchmarkRate).toFixed(2)}%
                <span className="ml-2 text-xs font-normal text-slate-600">
                  Eff. {formatDisplayDate(r.effectiveDate)}
                </span>
              </p>
              {r.lastCheckedAt && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Last checked: {formatTimestamp(r.lastCheckedAt)}
                </p>
              )}
              {r.sourceEvidence && <p className="mt-1.5 text-xs text-slate-600">{r.sourceEvidence}</p>}
            </div>
          ))}
        </section>

        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Deposit Rates</h2>
          <DataStatusBanner statusSummary={data.depositStatus} />
          {data.depositRates.map((r) => (
            <div key={r.id} className="rounded-lg border border-slate-100 bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{r.tenureLabel}</span>
                <StatusBadge status={r.verificationStatus} />
              </div>
              <p className="mt-1 tabular-nums text-base font-bold text-slate-900">
                General: {Number(r.generalRate).toFixed(2)}%
                {r.seniorRate ? ` • Senior: ${Number(r.seniorRate).toFixed(2)}%` : ''}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Eff. {formatDisplayDate(r.effectiveDate)}
              </p>
            </div>
          ))}
        </section>
      </div>

      {data.history.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Historical Rate Changes</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {data.history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-medium text-slate-900">{h.label}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    Eff. {formatDisplayDate(h.effectiveDate)}
                  </span>
                </div>
                <div className="tabular-nums font-semibold text-slate-900">
                  {h.previousRate ? `${Number(h.previousRate).toFixed(2)}% → ` : ''}
                  {Number(h.revisedRate).toFixed(2)}%
                  {h.deltaBps !== null ? ` (${formatBps(h.deltaBps)})` : ''}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
