import { useEffect } from 'react';
import { Link } from 'react-router-dom';

export function MethodologyPage() {
  useEffect(() => {
    document.title = 'Methodology & Verification | RatePulse India';
  }, []);
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Methodology, Verification &amp; Limitations
        </h1>
        <p className="text-sm text-slate-600">
          How RatePulse India collects interest rate announcements, verifies sources, and computes
          loan and deposit impact scenarios.
        </p>
      </header>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">1. Five-State Verification Model</h2>
        <ul className="space-y-2 text-sm text-slate-700">
          <li>
            <strong>Officially Verified:</strong> Confirmed directly by an RBI press release,
            notification, or official bank circular/rate page.
          </li>
          <li>
            <strong>Reported by Media:</strong> Detected from reputable financial publications
            (e.g., Economic Times, Mint) while official bank circular confirmation is pending.
          </li>
          <li>
            <strong>Borrower Reported:</strong> Submitted anonymously by a borrower or depositor;
            kept strictly separate from official rate tables.
          </li>
          <li>
            <strong>Awaiting Verification:</strong> Newly ingested item requiring human review.
          </li>
          <li>
            <strong>Rejected:</strong> Duplicate, unsupported, or inaccurate item excluded from
            public views.
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">2. Financial Calculation Formulas</h2>
        <div className="space-y-3 text-sm text-slate-700">
          <p>
            <strong>Reducing-Balance EMI:</strong> Uses the standard monthly compounding formula{' '}
            <code>EMI = P × r × (1 + r)^n / ((1 + r)^n - 1)</code> where{' '}
            <code>r = annual_rate / 1200</code>, with a deterministic linear fallback when{' '}
            <code>r = 0</code>.
          </p>
          <p>
            <strong>Tenure Extension:</strong> Solves logarithmically for remaining months at a
            constant EMI. If monthly interest exceeds or equals the current EMI, RatePulse flags
            that an EMI increase is required.
          </p>
          <p>
            <strong>Fixed Deposits:</strong> Uses a 365-day year convention. Cumulative FDs compound
            at the selected frequency (defaulting to quarterly for Indian banks). Monthly/quarterly
            payout FDs pay simple periodic interest without compounding principal.
          </p>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-slate-900">3. Data Limitations &amp; Corrections</h2>
        <p className="text-sm text-slate-700">
          RatePulse monitors public RSS feeds and official disclosures on a scheduled cadence. When
          no revision is detected, we explicitly state when sources were last checked rather than
          claiming a bank has not changed its rates.
        </p>
        <p className="text-sm text-slate-700">
          Spotted a rate revision or correction?{' '}
          <Link to="/report" className="font-semibold text-blue-700 hover:underline">
            Submit an anonymous rate report →
          </Link>
        </p>
      </section>
    </div>
  );
}
