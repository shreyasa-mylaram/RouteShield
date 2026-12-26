import React from 'react';
import { Leaf, Trees, X } from 'lucide-react';
import { ForestBackdrop } from './components/ForestBackdrop';
import { Navbar } from './components/Navbar';
import { AIDetectionPage } from './components/pages/AIDetectionPage';
import { AdminDashboardPage } from './components/pages/AdminDashboardPage';
import { AdminLoginPage } from './components/pages/AdminLoginPage';
import { ReportHazardPage } from './components/pages/ReportHazardPage';
import { RoadHazardMapPage } from './components/pages/RoadHazardMapPage';
import { UserLoginPage } from './components/pages/UserLoginPage';
import { RouteShieldProvider, useRouteShield } from './context/RouteShieldContext';
import { ThemeProvider } from './context/ThemeContext';

const ActivePage: React.FC = () => {
  const { page, adminToken } = useRouteShield();

  switch (page) {
    case 'detect':
      return <AIDetectionPage />;
    case 'report':
      return <ReportHazardPage />;
    case 'user_login':
      return <UserLoginPage />;
    case 'admin':
      return adminToken ? <AdminDashboardPage /> : <AdminLoginPage />;
    case 'map':
    default:
      return <RoadHazardMapPage />;
  }
};

const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useRouteShield();
  if (toasts.length === 0) return null;

  const toneMap = {
    info: 'border-blue-500/60 bg-[var(--rs-info-bg)] text-[var(--rs-text)]',
    success: 'border-emerald-500/60 bg-[var(--rs-safe-bg)] text-[var(--rs-text)]',
    warning: 'border-amber-500/60 bg-[var(--rs-medium-bg)] text-[var(--rs-text)]',
    error: 'border-red-500/60 bg-[var(--rs-critical-bg)] text-[var(--rs-text)]',
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium shadow-lg backdrop-blur-md ${toneMap[t.kind]}`}
        >
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="hover:opacity-80 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

const EcoFooter: React.FC = () => (
  <footer className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-5 pt-2 sm:px-6">
    <div className="rg-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--rs-text)]">
        <Trees className="h-4 w-4 text-[#107A4B]" />
        <span>Together for a Safer, Greener Tomorrow</span>
      </div>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#107A4B]/30 bg-[var(--rs-surface-muted)] px-3 py-1 text-[11px] font-semibold rs-accent-text">
        <Leaf className="h-3.5 w-3.5" />
        Green by Design
      </span>
    </div>
  </footer>
);

export const App: React.FC = () => (
  <ThemeProvider>
    <RouteShieldProvider>
      <div className="relative min-h-screen flex flex-col text-[var(--rs-text)]">
        <ForestBackdrop />
        <Navbar />
        <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 relative z-10">
          <ActivePage />
        </main>
        <EcoFooter />
        <ToastContainer />
      </div>
    </RouteShieldProvider>
  </ThemeProvider>
);

export default App;
