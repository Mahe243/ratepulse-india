import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AnnouncementDetailPage } from './pages/AnnouncementDetailPage';
import { BankDetailPage } from './pages/BankDetailPage';
import { BankRatesPage } from './pages/BankRatesPage';
import { DepositTrackerPage } from './pages/DepositTrackerPage';
import { HomePage } from './pages/HomePage';
import { MethodologyPage } from './pages/MethodologyPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RbiPolicyPage } from './pages/RbiPolicyPage';
import { ReportRateChangePage } from './pages/ReportRateChangePage';
import { TransmissionBoardPage } from './pages/TransmissionBoardPage';

const LoanCalculatorPage = lazy(() =>
  import('./pages/LoanCalculatorPage').then((m) => ({ default: m.LoanCalculatorPage })),
);
const FdCalculatorPage = lazy(() =>
  import('./pages/FdCalculatorPage').then((m) => ({ default: m.FdCalculatorPage })),
);
const AdminReviewPage = lazy(() => import('./pages/AdminReviewPage'));

export function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Suspense fallback={<p className="text-sm text-slate-500">Loading...</p>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/transmission" element={<TransmissionBoardPage />} />
            <Route path="/rbi-policy" element={<RbiPolicyPage />} />
            <Route path="/bank-rates" element={<BankRatesPage />} />
            <Route path="/banks/:slug" element={<BankDetailPage />} />
            <Route path="/calculators/loan" element={<LoanCalculatorPage />} />
            <Route path="/deposits" element={<DepositTrackerPage />} />
            <Route path="/calculators/fd" element={<FdCalculatorPage />} />
            <Route path="/announcements/:slug" element={<AnnouncementDetailPage />} />
            <Route path="/methodology" element={<MethodologyPage />} />
            <Route path="/report" element={<ReportRateChangePage />} />
            <Route path="/admin/review" element={<AdminReviewPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
