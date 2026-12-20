import React, { useState } from 'react';
import { Camera, Map, Menu, MessageSquarePlus, Shield, User, X } from 'lucide-react';
import { useRouteShield } from '../context/RouteShieldContext';
import { PageRoute } from '../types/hazard';

const NAV_ITEMS: Array<{
  id: PageRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}> = [
  {
    id: 'map',
    label: 'Road Hazard Map',
    icon: Map,
    activeClass: 'bg-[#A8D948] text-[#173B57] border-[#A8D948] shadow-sm',
  },
  {
    id: 'detect',
    label: 'AI Detection',
    icon: Camera,
    activeClass: 'bg-[#277DA1] text-white border-[#277DA1] shadow-sm',
  },
  {
    id: 'report',
    label: 'Report a Hazard',
    icon: MessageSquarePlus,
    activeClass: 'bg-[#F28C28] text-white border-[#F28C28] shadow-sm',
  },
];

export const Navbar: React.FC = () => {
  const { page, setPage, wsConnected, backendOnline, adminToken, adminUsername, currentUser } =
    useRouteShield();
  const [open, setOpen] = useState(false);

  const handleGo = (id: PageRoute) => {
    setPage(id);
    setOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#2A4E6C] bg-[#193B56] shadow-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleGo('map')}
          className="flex items-center gap-2.5 group focus:outline-none"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D96B91] shadow-md transition-transform group-hover:scale-105">
            <Shield className="h-5 w-5 text-white" />
          </div>
          <div className="text-left leading-tight">
            <div className="text-sm font-bold tracking-wide text-white">
              Route<span className="text-[#F8BBD0]">Shield</span>
            </div>
            <div className="text-[10.5px] text-white">Smart Road Safety</div>
          </div>
        </button>

        {/* Desktop Links */}
        <nav className="hidden md:flex items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleGo(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all duration-150 ${
                  active
                    ? item.activeClass
                    : 'text-[#F5F9FC] border-transparent hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right Login + Live Indicator + Mobile Menu Toggle */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleGo(adminToken ? 'admin' : 'user_login')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              page === 'user_login' || page === 'admin'
                ? 'bg-[#A8D948] text-[#173B57] border-[#A8D948]'
                : 'bg-white/10 text-white border-white/25 hover:bg-white/20'
            }`}
          >
            <User className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {adminToken
                ? `Admin (${adminUsername || 'Dashboard'})`
                : currentUser
                ? currentUser.name
                : 'Login'}
            </span>
          </button>

          <span
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
              backendOnline && wsConnected
                ? 'border-[#A8D948] bg-[#A8D948]/15 text-[#A8D948]'
                : backendOnline
                ? 'border-[#F28C28] bg-[#F28C28]/15 text-[#F28C28]'
                : 'border-[#D94B45] bg-[#D94B45]/15 text-[#D94B45]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                backendOnline && wsConnected
                  ? 'bg-[#A8D948] animate-pulse'
                  : backendOnline
                  ? 'bg-[#F28C28]'
                  : 'bg-[#D94B45]'
              }`}
            />
            {backendOnline && wsConnected
              ? 'Live Updates'
              : backendOnline
              ? 'Connecting…'
              : 'Backend Offline'}
          </span>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="md:hidden rounded-xl border border-white/30 bg-white/10 p-2 text-white"
            aria-label="Toggle menu"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Nav */}
      {open && (
        <nav className="md:hidden border-t border-white/15 bg-[#173B57] px-4 py-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleGo(item.id)}
                className={`w-full flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold ${
                  active
                    ? item.activeClass
                    : 'text-[#F5F9FC] border-transparent hover:bg-white/10'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleGo(adminToken ? 'admin' : 'user_login')}
            className="w-full flex items-center gap-2.5 rounded-xl border border-white/25 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
          >
            <User className="h-4 w-4" />
            {adminToken ? `Admin (${adminUsername || 'Dashboard'})` : currentUser ? currentUser.name : 'Login'}
          </button>
        </nav>
      )}
    </header>
  );
};
