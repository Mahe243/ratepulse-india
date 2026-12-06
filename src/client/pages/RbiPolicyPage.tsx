import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { DataStatusBanner } from '../components/DataStatusBanner';
import { StatusBadge } from '../components/StatusBadge';
import type { DataStatusSummary } from '../../domain/types';
import { formatBps } from '../../domain/finance';
import { apiGet, formatDisplayDate, type RbiPolicyEventItem } from '../lib/api';

interface RbiResponse {
  dataStatus: DataStatusSummary;
  events: RbiPolicyEventItem[];
}

export function RbiPolicyPage() {
  const [data, setData] = useState<RbiResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'RBI Monetary Policy Timeline | RatePulse India';
    apiGet<RbiResponse>('/api/v1/rbi')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          RBI Monetary Policy Timeline
        </h1>
        <p className="max-w-3xl text-sm text-slate-600">
          Chronological record of Reserve Bank of India MPC policy rate decisions (Repo, SDF, MSF,
          and Bank Rate) with announcement dates, effective dates, and official RBI source links.
        </p>
      </header>

      {data?.dataStatus && <DataStatusBanner statusSummary={data.dataStatus} />}

      {loading ? (
        <p className="text-sm text-slate-500">Loading RBI policy timeline...</p>
      ) : !data?.events?.length ? (
        <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
          No verified RBI policy events are currently recorded.
        </p>
      ) : (
        <div className="space-y-4">
          {data.events.map((ev) => (
            <article
              key={ev.id}
              className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>Announced: {formatDisplayDate(ev.announcementDate)}</span>
                    <span>•</span>
                    <span>Effective: {formatDisplayDate(ev.effectiveDate)}</span>
                    <span>•</span>
                    <span>Stance: {ev.mpcStance}</span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">{ev.title}</h2>
                </div>
                <StatusBadge status={ev.verificationStatus} isFixture={ev.isReferenceFixture} />
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-700">{ev.summary}</p>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4 sm:grid-cols-5">
                <div>
                  <span className="block text-xs text-slate-500">Repo Rate</span>
                  <span className="tabular-nums text-base font-bold text-slate-900">
                    {Number(ev.repoRate).toFixed(2)}%
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">Repo Change</span>
                  <span className="tabular-nums text-base font-semibold text-slate-900">
                    {formatBps(ev.repoDeltaBps)}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">SDF Rate</span>
                  <span className="tabular-nums text-base font-semibold text-slate-800">
                    {Number(ev.sdfRate).toFixed(2)}%
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">MSF Rate</span>
                  <span className="tabular-nums text-base font-semibold text-slate-800">
                    {Number(ev.msfRate).toFixed(2)}%
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-slate-500">Bank Rate</span>
                  <span className="tabular-nums text-base font-semibold text-slate-800">
                    {Number(ev.bankRate).toFixed(2)}%
                  </span>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <a
                  href={ev.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                >
                  Official RBI Release <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
