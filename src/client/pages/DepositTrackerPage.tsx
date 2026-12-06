import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { DataStatusBanner } from '../components/DataStatusBanner';
import { StatusBadge } from '../components/StatusBadge';
import type { DataStatusSummary } from '../../domain/types';
import { formatINR } from '../../domain/finance';
import {
  apiGet,
  formatCategoryLabel,
  formatDisplayDate,
  type DepositRateItem,
  type InstitutionItem,
} from '../lib/api';

interface DepositResponse {
  dataStatus: DataStatusSummary;
  rates: DepositRateItem[];
}

export function DepositTrackerPage() {
  const [institutions, setInstitutions] = useState<InstitutionItem[]>([]);
  const [data, setData] = useState<DepositResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [institutionSlug, setInstitutionSlug] = useState('');
  const [depositCategory, setDepositCategory] = useState('');
  const [payoutType, setPayoutType] = useState('');

  useEffect(() => {
    document.title = 'Deposit Rate Tracker (FD & Savings) | RatePulse India';
    apiGet<{ institutions: InstitutionItem[] }>('/api/v1/institutions').then((res) =>
      setInstitutions(res.institutions.filter((i) => i.category !== 'central_bank')),
    );
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (institutionSlug) params.set('institutionSlug', institutionSlug);
    if (depositCategory) params.set('depositCategory', depositCategory);
    if (payoutType) params.set('payoutType', payoutType);

    apiGet<DepositResponse>(`/api/v1/rates/deposits?${params.toString()}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [institutionSlug, depositCategory, payoutType]);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Deposit Rate Tracker (FD &amp; Savings)
        </h1>
        <p className="max-w-3xl text-sm text-slate-600">
          Compare Fixed Deposit and Savings Account rates across monitored banks. Revised FD rates
          apply only to new deposits and renewals. Existing locked-in FDs are unaffected.
        </p>
      </header>

      <section aria-label="Filter deposit rates" className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-3">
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
            Deposit Product
            <select
              value={depositCategory}
              onChange={(e) => setDepositCategory(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">All Products</option>
              <option value="fixed_deposit">Fixed Deposit (FD)</option>
              <option value="senior_citizen_fd">Senior Citizen FD</option>
              <option value="savings_account">Savings Account</option>
              <option value="special_fd">Special Tenure FD</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-slate-700">
            Payout Method
            <select
              value={payoutType}
              onChange={(e) => setPayoutType(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">All Payout Types</option>
              <option value="cumulative">Cumulative</option>
              <option value="quarterly">Quarterly Payout</option>
              <option value="monthly">Monthly Payout</option>
            </select>
          </label>
        </div>
      </section>

      {data?.dataStatus && <DataStatusBanner statusSummary={data.dataStatus} />}

      {loading ? (
        <p className="text-sm text-slate-500">Loading deposit rates...</p>
      ) : !data?.rates?.length ? (
        <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
          No verified deposit rate records match the selected filters yet.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Bank &amp; Product</th>
                  <th className="px-4 py-3">Tenure / Slab</th>
                  <th className="px-4 py-3">General Rate</th>
                  <th className="px-4 py-3">Senior Rate</th>
                  <th className="px-4 py-3">Terms</th>
                  <th className="px-4 py-3">Effective &amp; Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.rates.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{r.institutionName}</div>
                      <div className="text-xs text-slate-600">
                        {formatCategoryLabel(r.depositCategory)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-800">{r.tenureLabel}</td>
                    <td className="px-4 py-3.5 tabular-nums font-bold text-slate-900">
                      {Number(r.generalRate).toFixed(2)}%
                    </td>
                    <td className="px-4 py-3.5 tabular-nums font-semibold text-emerald-800">
                      {r.seniorRate ? `${Number(r.seniorRate).toFixed(2)}%` : '-'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      <span className="capitalize">{r.payoutType}</span>
                      {' • '}
                      {r.isCallable ? 'Callable' : 'Non-Callable'}
                      {r.minDepositInr && Number(r.minDepositInr) > 0
                        ? ` • Min ${formatINR(Number(r.minDepositInr))}`
                        : ''}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <span className="tabular-nums text-xs text-slate-600">
                          {formatDisplayDate(r.effectiveDate)}
                        </span>
                        <StatusBadge status={r.verificationStatus} isFixture={r.isReferenceFixture} />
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
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
