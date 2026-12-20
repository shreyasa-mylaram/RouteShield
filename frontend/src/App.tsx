import React from 'react';
import { X } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { AIDetectionPage } from './components/pages/AIDetectionPage';
import { AdminDashboardPage } from './components/pages/AdminDashboardPage';
import { AdminLoginPage } from './components/pages/AdminLoginPage';
import { ReportHazardPage } from './components/pages/ReportHazardPage';
import { RoadHazardMapPage } from './components/pages/RoadHazardMapPage';
import { UserLoginPage } from './components/pages/UserLoginPage';
import { RouteShieldProvider, useRouteShield } from './context/RouteShieldContext';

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
    info: 'border-[#277DA1] bg-[#FFFFFF] text-[#173B57]',
    success: 'border-[#A8D948] bg-[#F4FBE6] text-[#173B57]',
    warning: 'border-[#F28C28] bg-[#FFF5EB] text-[#9A4A07]',
    error: 'border-[#D94B45] bg-[#FDF0EF] text-[#8E2521]',
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium shadow-lg ${toneMap[t.kind]}`}
        >
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="opacity-70 hover:opacity-100 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const App: React.FC = () => (
  <RouteShieldProvider>
    <div className="min-h-screen bg-[#FFF1F5] text-[#193B56] flex flex-col">
      <Navbar />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-5 sm:px-6">
        <ActivePage />
      </main>
      <ToastContainer />
    </div>
  </RouteShieldProvider>
);

export default App;
