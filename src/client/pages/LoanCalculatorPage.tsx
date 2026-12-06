import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { FeedbackPrompt } from '../components/FeedbackPrompt';
import {
  STANDARD_BPS_SCENARIOS,
  calculateLoanImpact,
  formatBps,
  formatINR,
} from '../../domain/finance';
import { loanCalculatorInputSchema } from '../../domain/validation/schemas';
import {
  apiGet,
  formatBenchmarkLabel,
  formatInstitutionName,
  type LendingRateItem,
} from '../lib/api';

export function LoanCalculatorPage() {
  const [searchParams] = useSearchParams();

  useEffect(() => {
    document.title = 'Loan EMI Impact Calculator | RatePulse India';
  }, []);

  // Raw string/number inputs so invalid values are never silently coerced
  const [principalRaw, setPrincipalRaw] = useState('5000000');
  const [annualRateRaw, setAnnualRateRaw] = useState(() => searchParams.get('rate') || '8.5');
  const [tenureMonthsRaw, setTenureMonthsRaw] = useState('240');
  const [loanType, setLoanType] = useState<'floating' | 'fixed'>('floating');
  const [fixedEndDate, setFixedEndDate] = useState('');

  // Optional advanced loan context + verified bank prefill
  const [showAdvanced, setShowAdvanced] = useState(() => Boolean(searchParams.get('bank')));
  const [bankSlug, setBankSlug] = useState(() => searchParams.get('bank') || '');
  const [benchmark, setBenchmark] = useState(() => searchParams.get('benchmark') || 'EBLR');
  const [userSpreadRaw, setUserSpreadRaw] = useState('0');
  const [nextResetDate, setNextResetDate] = useState('');
  const [currentEmiOverrideRaw, setCurrentEmiOverrideRaw] = useState('');
  const [verifiedRates, setVerifiedRates] = useState<LendingRateItem[]>([]);

  useEffect(() => {
    apiGet<{ rates: LendingRateItem[] }>('/api/v1/rates/lending')
      .then((res) => setVerifiedRates(res.rates))
      .catch(() => {});
  }, []);

  const selectedBankRate = useMemo(() => {
    if (!bankSlug) return null;
    return (
      verifiedRates.find(
        (r) =>
          r.institutionSlug === bankSlug &&
          (!benchmark || r.benchmarkType === benchmark) &&
          r.rowStatus?.status !== 'EXPIRED' &&
          r.rowStatus?.status !== 'SOURCE_STALE',
      ) ?? null
    );
  }, [bankSlug, benchmark, verifiedRates]);

  const [selectedBps, setSelectedBps] = useState<number>(25);

  const validation = useMemo(() => {
    const p = principalRaw.trim() === '' ? Number.NaN : Number(principalRaw);
    const r = annualRateRaw.trim() === '' ? Number.NaN : Number(annualRateRaw);
    const t = tenureMonthsRaw.trim() === '' ? Number.NaN : Number(tenureMonthsRaw);
    const emiOvr =
      currentEmiOverrideRaw.trim() === '' ? undefined : Number(currentEmiOverrideRaw);

    return loanCalculatorInputSchema.safeParse({
      principal: p,
      annualRatePercent: r,
      remainingTenureMonths: t,
      currentEmiOverride: emiOvr,
    });
  }, [principalRaw, annualRateRaw, tenureMonthsRaw, currentEmiOverrideRaw]);

  const impact = useMemo(() => {
    if (!validation.success) return null;
    return calculateLoanImpact(validation.data, STANDARD_BPS_SCENARIOS);
  }, [validation]);

  const activeScenario = useMemo(() => {
    if (!impact || impact.scenarios.length === 0) return null;
    return impact.scenarios.find((s) => s.deltaBps === selectedBps) ?? impact.scenarios[0]!;
  }, [impact, selectedBps]);

  const fieldErrors = !validation.success ? validation.error.flatten().fieldErrors : {};

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Loan EMI Impact Calculator
        </h1>
        <p className="max-w-3xl text-sm text-slate-600">
          Model how a hypothetical interest rate change affects your monthly EMI or remaining loan
          tenure. These are mathematical scenarios, not predictions of what your bank will do.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Inputs */}
        <section
          aria-label="Loan parameters"
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
        >
          <h2 className="text-base font-bold text-slate-900">Your Loan Details</h2>

          <label className="block text-xs font-medium text-slate-700">
            Outstanding Principal (₹)
            <input
              type="number"
              value={principalRaw}
              onChange={(e) => setPrincipalRaw(e.target.value)}
              aria-invalid={Boolean(fieldErrors.principal)}
              className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {fieldErrors.principal?.[0] ? (
              <span role="alert" className="mt-1 block text-xs text-rose-700">
                {fieldErrors.principal[0]}
              </span>
            ) : (
              <span className="mt-1 block text-[11px] text-slate-500">
                {formatINR(Number(principalRaw) || 0)}
              </span>
            )}
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Current Rate (% p.a.)
              <input
                type="number"
                step={0.05}
                value={annualRateRaw}
                onChange={(e) => setAnnualRateRaw(e.target.value)}
                aria-invalid={Boolean(fieldErrors.annualRatePercent)}
                className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {fieldErrors.annualRatePercent?.[0] && (
                <span role="alert" className="mt-1 block text-xs text-rose-700">
                  {fieldErrors.annualRatePercent[0]}
                </span>
              )}
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Remaining Tenure (Months)
              <input
                type="number"
                value={tenureMonthsRaw}
                onChange={(e) => setTenureMonthsRaw(e.target.value)}
                aria-invalid={Boolean(fieldErrors.remainingTenureMonths)}
                className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {fieldErrors.remainingTenureMonths?.[0] && (
                <span role="alert" className="mt-1 block text-xs text-rose-700">
                  {fieldErrors.remainingTenureMonths[0]}
                </span>
              )}
            </label>
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-medium text-slate-700">Interest Rate Type</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['floating', 'fixed'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={loanType === type}
                  onClick={() => setLoanType(type)}
                  className={`min-h-[44px] rounded-lg border text-sm font-medium capitalize focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    loanType === type
                      ? 'border-blue-700 bg-blue-50 text-blue-800'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {type} Rate
                </button>
              ))}
            </div>
          </fieldset>

          {loanType === 'fixed' && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Fixed-rate loan:</strong> Your existing fixed-rate loan is unaffected by RBI
              repo or bank benchmark changes during the fixed tenure. The scenarios on the right
              apply only if you refinance or switch to a floating rate.
            </div>
          )}

          {/* Progressive Disclosure for Optional Context */}
          <div className="border-t border-slate-100 pt-3">
            <button
              type="button"
              aria-expanded={showAdvanced}
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between text-xs font-semibold text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <span>Benchmark, Reset Date &amp; Current EMI (Optional)</span>
              {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showAdvanced && (
              <div className="mt-3 space-y-3">
                <label className="block text-xs font-medium text-slate-700">
                  Bank / Lender (Prefills verified benchmark when available)
                  <select
                    value={bankSlug}
                    onChange={(e) => {
                      const slug = e.target.value;
                      setBankSlug(slug);
                      const match = verifiedRates.find(
                        (r) =>
                          r.institutionSlug === slug &&
                          r.rowStatus?.status !== 'EXPIRED' &&
                          r.rowStatus?.status !== 'SOURCE_STALE',
                      );
                      if (match) {
                        setBenchmark(match.benchmarkType);
                        const spread = Number(userSpreadRaw) || 0;
                        setAnnualRateRaw((Number(match.benchmarkRate) + spread).toFixed(2));
                      }
                    }}
                    className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    <option value="">Custom / Manual Rate</option>
                    <option value="bank-of-baroda">Bank of Baroda</option>
                    <option value="sbi">State Bank of India (SBI)</option>
                    <option value="punjab-national-bank">Punjab National Bank (PNB)</option>
                    <option value="hdfc-bank">HDFC Bank</option>
                    <option value="canara-bank">Canara Bank</option>
                    <option value="icici-bank">ICICI Bank</option>
                    <option value="axis-bank">Axis Bank</option>
                    <option value="kotak-mahindra-bank">Kotak Mahindra Bank</option>
                  </select>
                </label>

                {selectedBankRate && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-950">
                    <p>
                      Verified {selectedBankRate.institutionShortName} {selectedBankRate.benchmarkType}:{' '}
                      <strong className="tabular-nums">
                        {Number(selectedBankRate.benchmarkRate).toFixed(2)}%
                      </strong>{' '}
                      + Your Spread ({Number(userSpreadRaw || 0).toFixed(2)}%) ={' '}
                      <strong className="tabular-nums">
                        {(
                          Number(selectedBankRate.benchmarkRate) + (Number(userSpreadRaw) || 0)
                        ).toFixed(2)}
                        %
                      </strong>
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-medium text-slate-700">
                    Loan Benchmark
                    <select
                      value={benchmark}
                      onChange={(e) => setBenchmark(e.target.value)}
                      className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                    >
                      <option value="EBLR">EBLR / RLLR</option>
                      <option value="RLLR">RLLR (Repo Linked)</option>
                      <option value="MCLR_1Y">1-Year MCLR</option>
                      <option value="BASE_RATE">Base Rate</option>
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Your Contractual Spread (%)
                    <input
                      type="number"
                      step={0.05}
                      value={userSpreadRaw}
                      onChange={(e) => {
                        setUserSpreadRaw(e.target.value);
                        if (selectedBankRate) {
                          setAnnualRateRaw(
                            (
                              Number(selectedBankRate.benchmarkRate) +
                              (Number(e.target.value) || 0)
                            ).toFixed(2),
                          );
                        }
                      }}
                      className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
                    />
                  </label>
                </div>

                <label className="block text-xs font-medium text-slate-700">
                  Next Reset Date
                  <input
                    type="date"
                    value={nextResetDate}
                    onChange={(e) => setNextResetDate(e.target.value)}
                    className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Current EMI Override (₹, optional)
                  <input
                    type="number"
                    placeholder={
                      impact?.baseline.emi ? Math.round(impact.baseline.emi).toString() : ''
                    }
                    value={currentEmiOverrideRaw}
                    onChange={(e) => setCurrentEmiOverrideRaw(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.currentEmiOverride)}
                    className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
                  />
                  {fieldErrors.currentEmiOverride?.[0] && (
                    <span role="alert" className="mt-1 block text-xs text-rose-700">
                      {fieldErrors.currentEmiOverride[0]}
                    </span>
                  )}
                </label>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Results & Scenarios */}
        <section
          aria-label="Calculated loan scenarios"
          aria-live="polite"
          className="space-y-5 lg:col-span-7"
        >
          {!validation.success || !impact ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Please fix the invalid loan inputs to view scenarios.</p>
                <p className="mt-1 text-xs">
                  Principal must be positive, rate between 0% and 36%, and remaining tenure between
                  1 and 480 months.
                </p>
              </div>
            </div>
          ) : !impact.baseline.emiPossible ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Entered Current EMI is not sufficient</p>
                <p className="mt-1 text-xs">{impact.baseline.emiImpossibleReason}</p>
              </div>
            </div>
          ) : (
            <>
              {/* Baseline Summary */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Current Baseline
                  </h2>
                  {bankSlug && (
                    <span className="text-xs font-medium text-slate-600">
                      {formatInstitutionName(bankSlug)} • {formatBenchmarkLabel(benchmark)}
                      {nextResetDate ? ` • Reset: ${nextResetDate}` : ''}
                    </span>
                  )}
                </div>

                {impact.baseline.usingEmiOverride && (
                  <p className="mt-2 rounded bg-blue-50 px-3 py-1.5 text-xs text-blue-900">
                    Using your entered EMI of{' '}
                    <strong className="tabular-nums">{formatINR(impact.baseline.emi)}</strong>: at{' '}
                    {impact.baseline.annualRatePercent.toFixed(2)}%, your effective payoff tenure
                    is <strong className="tabular-nums">{impact.baseline.effectiveTenureMonths} months</strong>.
                  </p>
                )}

                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <span className="block text-xs text-slate-500">
                      {impact.baseline.usingEmiOverride ? 'Entered Current EMI' : 'Estimated Monthly EMI'}
                    </span>
                    <span className="tabular-nums text-2xl font-bold text-slate-900">
                      {formatINR(impact.baseline.emi)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-500">Total Interest Payable</span>
                    <span className="tabular-nums text-lg font-semibold text-slate-800">
                      {formatINR(impact.baseline.totalInterest)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-500">Total Repayment</span>
                    <span className="tabular-nums text-lg font-semibold text-slate-800">
                      {formatINR(impact.baseline.totalPayment)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Scenario Selector Chips */}
              {loanType === 'fixed' ? (
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
                  <h2 className="font-bold">Fixed-Rate Loan: No Immediate EMI Change</h2>
                  <p className="text-xs leading-relaxed">
                    Your EMI should not change during the fixed period. Enter the date your fixed
                    period ends to see what happens after.
                  </p>
                  <label className="block max-w-xs text-xs font-medium text-amber-950">
                    Fixed Period End Date (optional)
                    <input
                      type="date"
                      value={fixedEndDate}
                      onChange={(e) => setFixedEndDate(e.target.value)}
                      className="mt-1 block min-h-[40px] w-full rounded-lg border border-amber-300 bg-white px-3 text-sm text-slate-900"
                    />
                  </label>
                  {fixedEndDate && (
                    <p className="text-xs font-medium">
                      After {fixedEndDate}, your loan will reset to the prevailing floating benchmark
                      plus spread. Switch to <strong>Floating Rate</strong> above to model scenarios.
                    </p>
                  )}
                </div>
              ) : activeScenario ? (
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-slate-900">
                    Hypothetical Rate Change Scenario
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Select a basis-point shift to compare adjusting EMI vs. extending tenure.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {STANDARD_BPS_SCENARIOS.map((bps) => {
                      const disabled = impact.baseline.annualRatePercent + bps / 100 < 0;
                      return (
                        <button
                          key={bps}
                          type="button"
                          disabled={disabled}
                          aria-pressed={selectedBps === bps}
                          onClick={() => setSelectedBps(bps)}
                          className={`min-h-[44px] rounded-lg border px-3.5 text-sm font-semibold tabular-nums transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-40 ${
                            selectedBps === bps
                              ? 'border-blue-700 bg-blue-700 text-white'
                              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          {formatBps(bps)}
                        </button>
                      );
                    })}
                  </div>

                  {/* Side-by-Side Comparison */}
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <span className="text-xs font-semibold uppercase tracking-wide text-blue-800">
                        Option A: Adjust EMI
                      </span>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Keep remaining tenure at {impact.baseline.effectiveTenureMonths} months; rate
                        becomes{' '}
                        <strong className="tabular-nums">
                          {activeScenario.newRatePercent.toFixed(2)}%
                        </strong>
                        .
                      </p>
                      <div className="mt-3 space-y-2">
                        <div>
                          <span className="block text-xs text-slate-500">Revised EMI</span>
                          <span className="tabular-nums text-xl font-bold text-slate-900">
                            {formatINR(activeScenario.adjustEmi.newEmi)}
                          </span>
                          <span className="ml-2 tabular-nums text-xs font-semibold text-slate-700">
                            ({activeScenario.adjustEmi.emiDelta >= 0 ? '+' : ''}
                            {formatINR(activeScenario.adjustEmi.emiDelta)}/mo)
                          </span>
                        </div>
                        <div className="text-xs text-slate-600">
                          {activeScenario.adjustEmi.interestDelta < 0
                            ? 'Interest Savings: '
                            : 'Additional Interest: '}
                          <strong className="tabular-nums text-slate-900">
                            {formatINR(Math.abs(activeScenario.adjustEmi.interestDelta))}
                          </strong>
                        </div>
                        <div className="text-xs text-slate-600">
                          Revised Total:{' '}
                          <strong className="tabular-nums text-slate-900">
                            {formatINR(activeScenario.adjustEmi.totalPayment)}
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                        Option B: Maintain EMI &amp; Adjust Tenure
                      </span>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Keep EMI at {formatINR(impact.baseline.emi)}; let repayment duration change.
                      </p>
                      {activeScenario.extendTenure.possible ? (
                        <div className="mt-3 space-y-2">
                          <div>
                            <span className="block text-xs text-slate-500">Revised Tenure</span>
                            <span className="tabular-nums text-xl font-bold text-slate-900">
                              {activeScenario.extendTenure.newTenureMonths} months
                            </span>
                            <span className="ml-2 tabular-nums text-xs font-semibold text-slate-700">
                              ({(activeScenario.extendTenure.tenureDeltaMonths ?? 0) >= 0 ? '+' : ''}
                              {activeScenario.extendTenure.tenureDeltaMonths} mo)
                            </span>
                          </div>
                          <div className="text-xs text-slate-600">
                            {(activeScenario.extendTenure.interestDelta ?? 0) < 0
                              ? 'Interest Savings: '
                              : 'Additional Interest: '}
                            <strong className="tabular-nums text-slate-900">
                              {formatINR(Math.abs(activeScenario.extendTenure.interestDelta ?? 0))}
                            </strong>
                          </div>
                          <div className="text-xs text-slate-600">
                            Revised Total:{' '}
                            <strong className="tabular-nums text-slate-900">
                              {formatINR(activeScenario.extendTenure.totalPayment ?? 0)}
                            </strong>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3 rounded border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                          {activeScenario.extendTenure.reason}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Caveats */}
              <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                <p>
                  <strong>Important:</strong> An RBI repo rate change does not automatically
                  translate 1:1 into every borrower&apos;s interest rate.{' '}
                  {benchmark === 'EBLR' ||
                  benchmark === 'RLLR' ||
                  benchmark === 'RBI_REPO_DIRECT'
                    ? 'Repo-linked (EBLR/RLLR) loans must reset at least once every 3 months on your bank’s scheduled reset date.'
                    : 'MCLR and Base Rate loans adjust only on their contractual reset anniversary.'}{' '}
                  {nextResetDate
                    ? `Your next noted reset date is ${nextResetDate}.`
                    : 'Check your loan sanction letter for your exact reset date and contractual spread.'}
                </p>
              </div>
              <FeedbackPrompt context="loan calculator" />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
