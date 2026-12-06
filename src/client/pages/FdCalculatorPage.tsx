import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Info } from 'lucide-react';
import { FeedbackPrompt } from '../components/FeedbackPrompt';
import {
  calculateFDMaturity,
  calculateSavingsInterest,
  formatINR,
} from '../../domain/finance';
import type { CompoundingFrequency, PayoutType } from '../../domain/types';
import {
  fdCalculatorInputSchema,
  savingsCalculatorInputSchema,
} from '../../domain/validation/schemas';
import { apiGet, type DepositRateItem } from '../lib/api';

export function FdCalculatorPage() {
  useEffect(() => {
    document.title = 'FD & Savings Interest Calculator | RatePulse India';
  }, []);

  const [activeTab, setActiveTab] = useState<'fd' | 'savings'>('fd');

  // FD raw state + verified bank prefill
  const [bankSlug, setBankSlug] = useState('');
  const [verifiedDeposits, setVerifiedDeposits] = useState<DepositRateItem[]>([]);
  const [principalRaw, setPrincipalRaw] = useState('100000');
  const [fdRateRaw, setFdRateRaw] = useState('7.0');
  const [tenureDaysRaw, setTenureDaysRaw] = useState('365');
  const [customerCategory, setCustomerCategory] = useState<'general' | 'senior'>('general');
  const [compounding, setCompounding] = useState<CompoundingFrequency>('quarterly');
  const [payoutType, setPayoutType] = useState<PayoutType>('cumulative');

  useEffect(() => {
    apiGet<{ rates: DepositRateItem[] }>('/api/v1/rates/deposits?depositCategory=fixed_deposit')
      .then((res) => setVerifiedDeposits(res.rates))
      .catch(() => {});
  }, []);

  const matchedBankFd = useMemo(() => {
    if (!bankSlug) return null;
    const days = Number(tenureDaysRaw) || 365;
    return (
      verifiedDeposits.find(
        (d) =>
          d.institutionSlug === bankSlug &&
          days >= d.tenureMinDays &&
          days <= d.tenureMaxDays,
      ) ??
      verifiedDeposits.find((d) => d.institutionSlug === bankSlug) ??
      null
    );
  }, [bankSlug, tenureDaysRaw, verifiedDeposits]);

  useEffect(() => {
    if (!matchedBankFd) return;
    const applicable =
      customerCategory === 'senior' && matchedBankFd.seniorRate
        ? matchedBankFd.seniorRate
        : matchedBankFd.generalRate;
    setFdRateRaw(Number(applicable).toFixed(2));
  }, [matchedBankFd, customerCategory]);

  // Savings raw state
  const [avgBalanceRaw, setAvgBalanceRaw] = useState('250000');
  const [savingsDaysRaw, setSavingsDaysRaw] = useState('365');
  const [slab1RateRaw, setSlab1RateRaw] = useState('2.7');
  const [slab2RateRaw, setSlab2RateRaw] = useState('3.5');
  const [calcMode, setCalcMode] = useState<'progressive' | 'flat_tier'>('progressive');

  const fdValidation = useMemo(
    () =>
      fdCalculatorInputSchema.safeParse({
        principal: principalRaw.trim() === '' ? Number.NaN : Number(principalRaw),
        annualRatePercent: fdRateRaw.trim() === '' ? Number.NaN : Number(fdRateRaw),
        tenureDays: tenureDaysRaw.trim() === '' ? Number.NaN : Number(tenureDaysRaw),
        compoundingFrequency: compounding,
        payoutType,
      }),
    [principalRaw, fdRateRaw, tenureDaysRaw, compounding, payoutType],
  );

  const fdResult = useMemo(() => {
    if (!fdValidation.success) return null;
    return calculateFDMaturity(fdValidation.data);
  }, [fdValidation]);

  const savingsValidation = useMemo(
    () =>
      savingsCalculatorInputSchema.safeParse({
        averageDailyBalance: avgBalanceRaw.trim() === '' ? Number.NaN : Number(avgBalanceRaw),
        days: savingsDaysRaw.trim() === '' ? Number.NaN : Number(savingsDaysRaw),
        slab1Rate: slab1RateRaw.trim() === '' ? Number.NaN : Number(slab1RateRaw),
        slab2Rate: slab2RateRaw.trim() === '' ? Number.NaN : Number(slab2RateRaw),
      }),
    [avgBalanceRaw, savingsDaysRaw, slab1RateRaw, slab2RateRaw],
  );

  const savingsResult = useMemo(() => {
    if (!savingsValidation.success) return null;
    return calculateSavingsInterest({
      averageDailyBalance: savingsValidation.data.averageDailyBalance,
      days: savingsValidation.data.days,
      slabs: [
        { upToInr: 100000, annualRatePercent: savingsValidation.data.slab1Rate },
        { upToInr: null, annualRatePercent: savingsValidation.data.slab2Rate },
      ],
      calculationMode: calcMode,
    });
  }, [savingsValidation, calcMode]);

  const fdErrors = !fdValidation.success ? fdValidation.error.flatten().fieldErrors : {};
  const savErrors = !savingsValidation.success ? savingsValidation.error.flatten().fieldErrors : {};

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          FD &amp; Savings Interest Calculator
        </h1>
        <p className="max-w-3xl text-sm text-slate-600">
          Calculate Fixed Deposit maturity value with Indian quarterly compounding or periodic
          payouts, and estimate Savings Account interest using progressive or flat-tier slab rules.
        </p>
      </header>

      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
        <button
          type="button"
          aria-pressed={activeTab === 'fd'}
          onClick={() => setActiveTab('fd')}
          className={`min-h-[40px] rounded-md px-4 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 ${
            activeTab === 'fd' ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Fixed Deposit (FD)
        </button>
        <button
          type="button"
          aria-pressed={activeTab === 'savings'}
          onClick={() => setActiveTab('savings')}
          className={`min-h-[40px] rounded-md px-4 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 ${
            activeTab === 'savings'
              ? 'bg-blue-700 text-white'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Savings Account
        </button>
      </div>

      {activeTab === 'fd' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <h2 className="text-base font-bold text-slate-900">Deposit Parameters</h2>

            <label className="block text-xs font-medium text-slate-700">
              Bank (optional, prefills verified 1Y FD rate)
              <select
                value={bankSlug}
                onChange={(e) => setBankSlug(e.target.value)}
                className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">Custom / Manual Rate</option>
                <option value="bank-of-baroda">Bank of Baroda</option>
                <option value="sbi">State Bank of India (SBI)</option>
                <option value="hdfc-bank">HDFC Bank</option>
                <option value="canara-bank">Canara Bank</option>
                <option value="punjab-national-bank">Punjab National Bank (Not tracked yet)</option>
                <option value="icici-bank">ICICI Bank (Not tracked yet)</option>
                <option value="axis-bank">Axis Bank (Not tracked yet)</option>
                <option value="kotak-mahindra-bank">Kotak Mahindra Bank (Not tracked yet)</option>
              </select>
              {bankSlug && !matchedBankFd && (
                <span className="mt-1 block text-[11px] text-amber-800">
                  No verified FD rate is tracked for this bank yet. Enter the rate manually below.
                </span>
              )}
              {matchedBankFd && (
                <span className="mt-1 block text-[11px] text-emerald-800">
                  Prefilled from verified {matchedBankFd.institutionShortName} rate card (
                  {matchedBankFd.tenureLabel}).
                </span>
              )}
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Deposit Principal (₹)
              <input
                type="number"
                value={principalRaw}
                onChange={(e) => setPrincipalRaw(e.target.value)}
                aria-invalid={Boolean(fdErrors.principal)}
                className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
              />
              {fdErrors.principal?.[0] ? (
                <span role="alert" className="mt-1 block text-xs text-rose-700">
                  {fdErrors.principal[0]}
                </span>
              ) : (
                <span className="mt-1 block text-[11px] text-slate-500">
                  {formatINR(Number(principalRaw) || 0)}
                </span>
              )}
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                {customerCategory === 'senior'
                  ? 'Senior Citizen Interest Rate (% p.a.)'
                  : 'Interest Rate (% p.a.)'}
                <input
                  type="number"
                  step={0.05}
                  value={fdRateRaw}
                  onChange={(e) => setFdRateRaw(e.target.value)}
                  aria-invalid={Boolean(fdErrors.annualRatePercent)}
                  className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
                />
                {customerCategory === 'senior' && (
                  <span className="mt-1 block text-[11px] text-slate-500">
                    Enter the applicable senior citizen FD rate (typically +0.50% over general).
                  </span>
                )}
                {fdErrors.annualRatePercent?.[0] && (
                  <span role="alert" className="mt-1 block text-xs text-rose-700">
                    {fdErrors.annualRatePercent[0]}
                  </span>
                )}
              </label>

              <label className="block text-xs font-medium text-slate-700">
                Tenure (Days)
                <input
                  type="number"
                  value={tenureDaysRaw}
                  onChange={(e) => setTenureDaysRaw(e.target.value)}
                  aria-invalid={Boolean(fdErrors.tenureDays)}
                  className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
                />
                {fdErrors.tenureDays?.[0] && (
                  <span role="alert" className="mt-1 block text-xs text-rose-700">
                    {fdErrors.tenureDays[0]}
                  </span>
                )}
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                Customer Category
                <select
                  value={customerCategory}
                  onChange={(e) => setCustomerCategory(e.target.value as 'general' | 'senior')}
                  className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="general">General Public</option>
                  <option value="senior">Senior Citizen (60+)</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-700">
                Payout Method
                <select
                  value={payoutType}
                  onChange={(e) => setPayoutType(e.target.value as PayoutType)}
                  className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="cumulative">Cumulative (At Maturity)</option>
                  <option value="quarterly">Quarterly Payout</option>
                  <option value="monthly">Monthly Payout</option>
                </select>
              </label>
            </div>

            {payoutType === 'cumulative' && (
              <label className="block text-xs font-medium text-slate-700">
                Compounding Frequency
                <select
                  value={compounding}
                  onChange={(e) => setCompounding(e.target.value as CompoundingFrequency)}
                  className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="quarterly">Quarterly (Standard Indian Bank FD)</option>
                  <option value="monthly">Monthly</option>
                  <option value="half_yearly">Half-Yearly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </label>
            )}
          </section>

          <section aria-live="polite" className="space-y-4 lg:col-span-7">
            {!fdResult ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <p>Enter valid FD parameters (positive principal, rate 0.01% to 20%, tenure 7 to 3,650 days).</p>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    FD Maturity Summary (
                    {customerCategory === 'senior' ? 'Senior Citizen' : 'General'})
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div>
                      <span className="block text-xs text-slate-500">Maturity Value</span>
                      <span className="tabular-nums text-2xl font-bold text-slate-900">
                        {formatINR(fdResult.maturityAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-slate-500">Total Interest Earned</span>
                      <span className="tabular-nums text-xl font-bold text-emerald-800">
                        {formatINR(fdResult.totalInterest)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-slate-500">Effective Annual Yield</span>
                      <span className="tabular-nums text-xl font-semibold text-slate-900">
                        {fdResult.effectiveAnnualYieldPercent.toFixed(2)}%
                      </span>
                    </div>
                  </div>

                  {fdResult.periodicPayout !== null && (
                    <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
                      Approximate {payoutType} interest payout:{' '}
                      <strong className="tabular-nums">{formatINR(fdResult.periodicPayout)}</strong>
                      {payoutType === 'monthly' && (
                        <span className="ml-1 text-xs">
                          (approximate, as some banks apply discounted monthly payout rates)
                        </span>
                      )}
                      . Principal ({formatINR(fdResult.principal)}) is returned at maturity.
                    </div>
                  )}
                </div>

                <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  <p>
                    Assumes a 365-day year convention and pre-tax interest. TDS may apply per Income
                    Tax rules if annual interest exceeds statutory thresholds.
                  </p>
                </div>
                <FeedbackPrompt context="FD calculator" />
              </>
            )}
          </section>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <h2 className="text-base font-bold text-slate-900">Savings Account Parameters</h2>

            <label className="block text-xs font-medium text-slate-700">
              Average Daily Balance (₹)
              <input
                type="number"
                value={avgBalanceRaw}
                onChange={(e) => setAvgBalanceRaw(e.target.value)}
                className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
              />
              {savErrors.averageDailyBalance?.[0] ? (
                <span role="alert" className="mt-1 block text-xs text-rose-700">
                  {savErrors.averageDailyBalance[0]}
                </span>
              ) : (
                <span className="mt-1 block text-[11px] text-slate-500">
                  {formatINR(Number(avgBalanceRaw) || 0)}
                </span>
              )}
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                Rate up to ₹1,00,000 (%)
                <input
                  type="number"
                  step={0.05}
                  value={slab1RateRaw}
                  onChange={(e) => setSlab1RateRaw(e.target.value)}
                  className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
                />
                {savErrors.slab1Rate?.[0] && (
                  <span role="alert" className="mt-1 block text-xs text-rose-700">
                    {savErrors.slab1Rate[0]}
                  </span>
                )}
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Rate above ₹1,00,000 (%)
                <input
                  type="number"
                  step={0.05}
                  value={slab2RateRaw}
                  onChange={(e) => setSlab2RateRaw(e.target.value)}
                  className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
                />
                {savErrors.slab2Rate?.[0] && (
                  <span role="alert" className="mt-1 block text-xs text-rose-700">
                    {savErrors.slab2Rate[0]}
                  </span>
                )}
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                Period (Days)
                <input
                  type="number"
                  value={savingsDaysRaw}
                  onChange={(e) => setSavingsDaysRaw(e.target.value)}
                  className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900"
                />
                {savErrors.days?.[0] && (
                  <span role="alert" className="mt-1 block text-xs text-rose-700">
                    {savErrors.days[0]}
                  </span>
                )}
              </label>

              <label className="block text-xs font-medium text-slate-700">
                Slab Calculation Rule
                <select
                  value={calcMode}
                  onChange={(e) => setCalcMode(e.target.value as 'progressive' | 'flat_tier')}
                  className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="progressive">Progressive (Incremental Slabs)</option>
                  <option value="flat_tier">Flat Tier (Entire Balance)</option>
                </select>
              </label>
            </div>
          </section>

          <section aria-live="polite" className="space-y-4 lg:col-span-7">
            {!savingsResult ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <p>Enter valid savings account parameters to view the interest estimate.</p>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Estimated Savings Interest
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <span className="block text-xs text-slate-500">
                        Estimated Interest ({savingsResult.days} days)
                      </span>
                      <span className="tabular-nums text-2xl font-bold text-emerald-800">
                        {formatINR(savingsResult.totalInterest)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-slate-500">Blended Annual Rate</span>
                      <span className="tabular-nums text-xl font-semibold text-slate-900">
                        {savingsResult.effectiveAnnualRatePercent.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  <p>
                    Banks calculate savings interest on daily end-of-day balances and credit it
                    quarterly, but differ on whether higher slab rates apply incrementally or to
                    the entire balance.
                  </p>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
