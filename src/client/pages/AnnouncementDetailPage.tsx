import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { formatBps } from '../../domain/finance';
import { apiGet, formatDisplayDate, type AnnouncementItem } from '../lib/api';

interface AnnouncementDetailResponse {
  announcement: AnnouncementItem;
  sources: Array<{
    id: string;
    sourceUrl: string;
    publisher: string;
    sourceType: string;
    fetchedAt: string;
  }>;
  history: Array<{
    id: string;
    label: string;
    previousRate: string | null;
    revisedRate: string;
    deltaBps: number | null;
    effectiveDate: string;
    verificationStatus: string;
    sourceUrl: string;
  }>;
}

export function AnnouncementDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<AnnouncementDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    apiGet<AnnouncementDetailResponse>(`/api/v1/announcements/${slug}`)
      .then((res) => {
        setData(res);
        document.title = `${res.announcement.title} | RatePulse India`;
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <p className="text-sm text-slate-500">Loading announcement details...</p>;
  if (error || !data) {
    return (
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-sm font-medium text-rose-700">{error ?? 'Announcement not found.'}</p>
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700">
          <ArrowLeft className="h-4 w-4" /> Back to overview
        </Link>
      </div>
    );
  }

  const { announcement: ann, sources, history } = data;

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to overview
      </Link>

      <article className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            {ann.institutionName ?? 'Monitored Financial Institution'}
          </span>
          <StatusBadge status={ann.verificationStatus} isFixture={ann.isReferenceFixture} />
        </div>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{ann.title}</h1>

        <div className="mt-5 grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
          <div>
            <span className="block text-xs text-slate-500">Previous Rate</span>
            <span className="tabular-nums text-lg font-semibold text-slate-800">
              {ann.previousRate ? `${Number(ann.previousRate).toFixed(2)}%` : '-'}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Revised Rate</span>
            <span className="tabular-nums text-lg font-bold text-slate-900">
              {ann.revisedRate ? `${Number(ann.revisedRate).toFixed(2)}%` : 'See source'}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Change (bps)</span>
            <span className="tabular-nums text-lg font-semibold text-slate-900">
              {ann.deltaBps !== null ? formatBps(ann.deltaBps) : '-'}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Effective Date</span>
            <span className="tabular-nums text-sm font-semibold text-slate-900">
              {formatDisplayDate(ann.effectiveDate)}
            </span>
          </div>
        </div>

        <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-700">
          <div>
            <h2 className="font-semibold text-slate-900">Summary</h2>
            <p className="mt-1">{ann.summary}</p>
          </div>
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4">
            <h2 className="font-semibold text-slate-900">Potential Customer Implications</h2>
            <p className="mt-1 text-slate-700">{ann.customerImplication}</p>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {ann.verificationStatus === 'officially_verified' ? 'Official Sources' : 'Sources'}
          </h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {sources.map((src) => (
              <li key={src.id} className="flex items-center justify-between gap-2">
                <span className="text-slate-700">
                  {src.publisher} ({src.sourceType.replace(/_/g, ' ')})
                </span>
                <a
                  href={src.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                >
                  Open Source <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </article>

      {history.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Historical Rate Record</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-medium text-slate-900">{h.label}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    Eff. {formatDisplayDate(h.effectiveDate)}
                  </span>
                </div>
                <div className="tabular-nums font-semibold text-slate-900">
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
