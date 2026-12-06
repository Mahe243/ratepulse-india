import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, RefreshCw, Shield } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { formatDisplayDate } from '../lib/api';

interface QueueData {
  pendingAnnouncements: Array<{
    id: string;
    title: string;
    category: string;
    productCategory: string;
    previousRate: string | null;
    revisedRate: string | null;
    announcementDate: string;
    verificationStatus: string;
    summary: string;
    canonicalUrl: string | null;
    institutionName: string | null;
  }>;
  pendingReports: Array<{
    id: string;
    reportType: string;
    productCategory: string;
    previousRate: string;
    revisedRate: string;
    effectiveDate: string;
    notes: string | null;
    status: string;
    institutionName: string;
  }>;
  alerts: Array<{
    code: string;
    severity: string;
    message: string;
  }>;
}

interface AnalyticsData {
  today: { uniqueVisitors: number; pageViews: number };
  last7Days: { uniqueVisitors: number; pageViews: number };
  allTime: { uniqueVisitors: number; pageViews: number };
  topPages: Array<{ path: string; views: number }>;
}

export function AdminReviewPage() {
  const [token, setToken] = useState('');
  const [authed, setAuthed] = useState(false);
  const [data, setData] = useState<QueueData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Admin Review Queue | RatePulse India';
  }, []);

  async function loadQueue(authToken: string) {
    setBusy(true);
    setError(null);
    try {
      const [queueRes, analyticsRes] = await Promise.all([
        fetch('/api/v1/admin/queue', {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
        fetch('/api/v1/admin/analytics', {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
      ]);
      if (!queueRes.ok) {
        throw new Error(
          queueRes.status === 401 ? 'Invalid admin token.' : `Error ${queueRes.status}`,
        );
      }
      const json = (await queueRes.json()) as QueueData;
      setData(json);
      if (analyticsRes.ok) {
        setAnalytics((await analyticsRes.json()) as AnalyticsData);
      }
      setAuthed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load queue');
      setAuthed(false);
    } finally {
      setBusy(false);
    }
  }

  async function moderateAnnouncement(id: string, action: 'verify' | 'mark_media' | 'reject') {
    setBusy(true);
    await fetch(`/api/v1/admin/announcements/${id}/moderate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, reason: `Admin review queue action: ${action}` }),
    });
    await loadQueue(token);
  }

  async function moderateReport(id: string, action: 'verify' | 'reject') {
    setBusy(true);
    await fetch(`/api/v1/admin/reports/${id}/moderate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, reason: `Admin report review: ${action}` }),
    });
    await loadQueue(token);
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    await loadQueue(token);
  }

  if (!authed) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 text-slate-900">
          <Shield className="h-5 w-5 text-blue-700" aria-hidden="true" />
          <h1 className="text-lg font-bold">Protected Admin Review Queue</h1>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Enter your `ADMIN_API_TOKEN` to review ingested bank candidates, BSE filings, and
          borrower reports.
        </p>
        {error && (
          <p role="alert" className="mt-3 rounded bg-rose-50 p-2.5 text-xs text-rose-800">
            {error}
          </p>
        )}
        <form onSubmit={handleLogin} className="mt-4 space-y-3">
          <label className="block text-xs font-medium text-slate-700">
            Admin Token
            <input
              type="password"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] w-full rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800"
          >
            {busy ? 'Authenticating...' : 'Open Review Queue'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Admin Verification &amp; Review Queue</h1>
        <button
          type="button"
          onClick={() => loadQueue(token)}
          disabled={busy}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
        </button>
      </div>

      {analytics && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">
            Private Visitor Traffic (Admin Only)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Unique visitors are counted via daily-salted IP hashes (zero PII stored).
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
              <span className="block text-xs text-slate-500">Today (IST)</span>
              <span className="tabular-nums text-xl font-bold text-slate-900">
                {analytics.today.uniqueVisitors} visitors
              </span>
              <span className="block tabular-nums text-xs text-slate-600">
                {analytics.today.pageViews} page views
              </span>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
              <span className="block text-xs text-slate-500">Last 7 Days</span>
              <span className="tabular-nums text-xl font-bold text-slate-900">
                {analytics.last7Days.uniqueVisitors} visitors
              </span>
              <span className="block tabular-nums text-xs text-slate-600">
                {analytics.last7Days.pageViews} page views
              </span>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
              <span className="block text-xs text-slate-500">All Time</span>
              <span className="tabular-nums text-xl font-bold text-slate-900">
                {analytics.allTime.uniqueVisitors} visitors
              </span>
              <span className="block tabular-nums text-xs text-slate-600">
                {analytics.allTime.pageViews} page views
              </span>
            </div>
          </div>
          {analytics.topPages.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Top Pages
              </h3>
              <ul className="mt-2 grid gap-1.5 text-xs sm:grid-cols-2">
                {analytics.topPages.map((p) => (
                  <li key={p.path} className="flex justify-between rounded bg-slate-50 px-2.5 py-1.5">
                    <span className="font-mono text-slate-800">{p.path}</span>
                    <span className="tabular-nums font-semibold text-slate-900">{p.views}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {data?.alerts && data.alerts.length > 0 && (
        <section className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-amber-950">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Monitoring Alerts
          </h2>
          <ul className="space-y-1 text-xs text-amber-900">
            {data.alerts.map((a, i) => (
              <li key={i}>
                <strong>{a.code}:</strong> {a.message}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          Ingested Candidates ({data?.pendingAnnouncements.length ?? 0})
        </h2>
        <div className="space-y-3">
          {data?.pendingAnnouncements.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  {item.institutionName ?? 'Monitored Source'} • {formatDisplayDate(item.announcementDate)}
                </span>
                <StatusBadge status={item.verificationStatus} />
              </div>
              <h3 className="mt-1 font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-xs text-slate-600">{item.summary}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => moderateAnnouncement(item.id, 'verify')}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                </button>
                <button
                  type="button"
                  onClick={() => moderateAnnouncement(item.id, 'mark_media')}
                  className="min-h-[36px] rounded border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900"
                >
                  Mark as Media
                </button>
                <button
                  type="button"
                  onClick={() => moderateAnnouncement(item.id, 'reject')}
                  className="min-h-[36px] rounded border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-800"
                >
                  Reject
                </button>
                {item.canonicalUrl && (
                  <a
                    href={item.canonicalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                  >
                    Source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">
          Community Borrower Reports ({data?.pendingReports.length ?? 0})
        </h2>
        <div className="space-y-3">
          {data?.pendingReports.map((rep) => (
            <div key={rep.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">{rep.institutionName}</span>
                <StatusBadge status={rep.status} />
              </div>
              <p className="mt-1 text-xs text-slate-700">
                {rep.previousRate}% → {rep.revisedRate}% (Eff. {formatDisplayDate(rep.effectiveDate)})
              </p>
              {rep.notes && <p className="mt-1 text-xs text-slate-600">{rep.notes}</p>}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => moderateReport(rep.id, 'verify')}
                  className="min-h-[36px] rounded bg-emerald-700 px-3 text-xs font-semibold text-white"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={() => moderateReport(rep.id, 'reject')}
                  className="min-h-[36px] rounded border border-rose-300 bg-rose-50 px-3 text-xs font-semibold text-rose-800"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default AdminReviewPage;
