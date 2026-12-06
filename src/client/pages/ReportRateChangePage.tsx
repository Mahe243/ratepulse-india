import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import {
  BENCHMARK_TYPES,
  REPORT_TYPES,
  type BenchmarkType,
  type ReportType,
} from '../../domain/types';
import { containsSensitivePII } from '../../domain/validation/schemas';
import { apiGet, apiPost, formatBenchmarkLabel, type InstitutionItem } from '../lib/api';

function getTodayIST(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  home_loan_rate_revised: 'My bank revised my home loan rate',
  emi_changed_after_reset: 'My EMI changed after the latest reset',
  fd_rate_revised: 'My bank revised its FD rate',
  savings_rate_changed: 'My savings account interest rate changed',
};

export function ReportRateChangePage() {
  const [institutions, setInstitutions] = useState<InstitutionItem[]>([]);
  const [institutionId, setInstitutionId] = useState('');
  const [reportType, setReportType] = useState<ReportType>('home_loan_rate_revised');
  const [productCategory, setProductCategory] = useState('home_loan');
  const [benchmarkType, setBenchmarkType] = useState<string>('EBLR');
  const [previousRate, setPreviousRate] = useState('');
  const [revisedRate, setRevisedRate] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(getTodayIST);
  const [supportingUrl, setSupportingUrl] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Report a Rate Change | RatePulse India';
    apiGet<{ institutions: InstitutionItem[] }>('/api/v1/institutions').then((res) => {
      const banks = res.institutions.filter((i) => i.category !== 'central_bank');
      setInstitutions(banks);
      if (banks[0]) setInstitutionId(banks[0].id);
    });
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (notes && containsSensitivePII(notes)) {
      setError('Please remove any PAN, Aadhaar, or account numbers before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiPost<{ message: string }>('/api/v1/reports', {
        institutionId,
        reportType,
        productCategory,
        benchmarkType: benchmarkType ? (benchmarkType as BenchmarkType) : null,
        previousRate: Number(previousRate),
        revisedRate: Number(revisedRate),
        effectiveDate,
        supportingUrl: supportingUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setSuccessMsg(res.message);
      setPreviousRate('');
      setRevisedRate('');
      setSupportingUrl('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Report a Bank Rate Change (Anonymous)
        </h1>
        <p className="text-sm text-slate-600">
          Help fellow borrowers and depositors spot rate revisions early. Community reports are
          labelled <strong>Borrower Reported</strong> and kept separate from verified bank
          disclosures.
        </p>
      </header>

      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <p>
          <strong>Privacy Guard:</strong> Never enter your Loan Account Number, PAN, Aadhaar,
          phone number, OTPs, or personal details. We do not ask for or store personal identifiers.
        </p>
      </div>

      {successMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <p>{successMsg}</p>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
      >
        <label className="block text-xs font-medium text-slate-700">
          Bank / Institution
          <select
            required
            value={institutionId}
            onChange={(e) => setInstitutionId(e.target.value)}
            className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          >
            {institutions.length === 0 && <option value="">No institutions loaded</option>}
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-medium text-slate-700">
          What changed?
          <select
            value={reportType}
            onChange={(e) => {
              const val = e.target.value as ReportType;
              setReportType(val);
              if (val === 'fd_rate_revised') {
                setProductCategory('fixed_deposit');
                setBenchmarkType('');
              } else if (val === 'savings_rate_changed') {
                setProductCategory('savings_account');
                setBenchmarkType('');
              } else {
                setProductCategory('home_loan');
                if (!benchmarkType) setBenchmarkType('EBLR');
              }
            }}
            className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          >
            {REPORT_TYPES.map((rt) => (
              <option key={rt} value={rt}>
                {REPORT_TYPE_LABELS[rt]}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          {(reportType === 'home_loan_rate_revised' ||
            reportType === 'emi_changed_after_reset') && (
            <label className="block text-xs font-medium text-slate-700">
              Loan Benchmark (if applicable)
              <select
                value={benchmarkType}
                onChange={(e) => setBenchmarkType(e.target.value)}
                className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Not Sure / Other</option>
                {BENCHMARK_TYPES.map((b) => (
                  <option key={b} value={b}>
                    {formatBenchmarkLabel(b)}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-xs font-medium text-slate-700">
            Effective Date
            <input
              type="date"
              required
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-slate-700">
            Previous Rate (% p.a.)
            <input
              type="number"
              required
              min={0.01}
              max={45}
              step={0.01}
              placeholder="e.g. 8.75"
              value={previousRate}
              onChange={(e) => setPreviousRate(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
            />
          </label>
          <label className="block text-xs font-medium text-slate-700">
            Revised Rate (% p.a.)
            <input
              type="number"
              required
              min={0.01}
              max={45}
              step={0.01}
              placeholder="e.g. 8.50"
              value={revisedRate}
              onChange={(e) => setRevisedRate(e.target.value)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
            />
          </label>
        </div>

        <label className="block text-xs font-medium text-slate-700">
          Supporting Public URL (optional, https:// only)
          <input
            type="url"
            placeholder="https://..."
            value={supportingUrl}
            onChange={(e) => setSupportingUrl(e.target.value)}
            className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
          />
        </label>

        <label className="block text-xs font-medium text-slate-700">
          Non-Personal Context Note (optional, max 500 chars)
          <textarea
            rows={3}
            maxLength={500}
            placeholder="e.g. Received reset notice for quarterly EBLR cycle."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900"
          />
        </label>

        <button
          type="submit"
          disabled={submitting || !institutionId}
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {submitting ? 'Submitting...' : 'Submit Anonymous Report'}
        </button>
      </form>
    </div>
  );
}
