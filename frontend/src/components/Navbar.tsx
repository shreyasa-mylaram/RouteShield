import React, { useState } from 'react';
import {
  Camera,
  Leaf,
  Map,
  Menu,
  MessageSquarePlus,
  Monitor,
  Moon,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useRouteShield } from '../context/RouteShieldContext';
import { AppearanceMode, useTheme } from '../context/ThemeContext';
import { PageRoute } from '../types/hazard';

const NAV_ITEMS: Array<{
  id: PageRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'map', label: 'Road Hazard Map', icon: Map },
  { id: 'detect', label: 'AI Detection', icon: Camera },
  { id: 'report', label: 'Report a Hazard', icon: MessageSquarePlus },
];

const THEME_OPTIONS: Array<{
  id: AppearanceMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

export const Navbar: React.FC = () => {
  const { page, setPage, wsConnected, backendOnline, adminToken, adminUsername, currentUser } =
    useRouteShield();
  const { appearance, setAppearance } = useTheme();
  const [open, setOpen] = useState(false);

  const handleGo = (id: PageRoute) => {
    setPage(id);
    setOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#174D38] bg-[#0B2D20] shadow-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand with Road Shield + Green Leaf Accent */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleGo('map')}
            className="flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#107A4B] rounded-xl"
          >
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#107A4B] to-[#0E3B2A] border border-[#D1EADE]/25 shadow-md transition-transform group-hover:scale-105">
              <Shield className="h-5 w-5 text-[#EAF5EE]" />
              <Leaf className="absolute -bottom-1 -right-1 h-3.5 w-3.5 text-[#D1EADE] fill-[#107A4B]" />
            </div>
            <div className="text-left leading-tight">
              <div className="text-sm font-bold tracking-wide text-white">
                Route<span className="text-[#D1EADE]">Shield</span>
              </div>
              <div className="text-[10.5px] text-[#7DA087]">Pine &amp; Mist Safety</div>
            </div>
          </button>

          <span className="hidden xl:inline-flex items-center gap-1 rounded-full border border-[#D1EADE]/20 bg-[#0E3B2A] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D1EADE]">
            <Leaf className="h-3 w-3 text-[#34D399]" />
            Environmental
          </span>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1.5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleGo(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34D399] ${
                  active
                    ? 'bg-[#107A4B] text-white border-[#34D399]/40 shadow-sm'
                    : 'text-[#EAF5EE] border-transparent hover:bg-[#0E3B2A] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right Controls: Theme Toggle + Login + System Status */}
        <div className="flex items-center gap-2">
          {/* Light / Dark / System Toggle */}
          <div
            className="hidden sm:inline-flex items-center rounded-xl border border-[#174D38] bg-[#071F16] p-0.5"
            role="group"
            aria-label="Theme appearance"
          >
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = appearance === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAppearance(opt.id)}
                  title={`${opt.label} theme`}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                    selected
                      ? 'bg-[#107A4B] text-white'
                      : 'text-[#D1EADE] hover:text-white hover:bg-[#0E3B2A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Login / Admin / User button */}
          <button
            type="button"
            onClick={() => handleGo(adminToken ? 'admin' : 'user_login')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              page === 'user_login' || page === 'admin'
                ? 'bg-[#D1EADE] text-[#0B2D20] border-[#D1EADE]'
                : 'bg-[#0E3B2A] text-white border-[#174D38] hover:bg-[#107A4B]'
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

          {/* Semantic System Status Badge */}
          <span
            className={`hidden md:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              backendOnline && wsConnected
                ? 'border-emerald-400/50 bg-[#0E3B2A] text-[#D1EADE]'
                : backendOnline
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                : 'border-red-400/60 bg-red-500/20 text-red-100'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                backendOnline && wsConnected
                  ? 'bg-emerald-400 animate-pulse ring-2 ring-emerald-400/30'
                  : backendOnline
                  ? 'bg-amber-400'
                  : 'bg-red-400'
              }`}
            />
            {backendOnline && wsConnected
              ? 'System Online • 24/7'
              : backendOnline
              ? 'Connecting…'
              : 'Offline'}
          </span>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="lg:hidden rounded-xl border border-[#174D38] bg-[#0E3B2A] p-2 text-white"
            aria-label="Toggle menu"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Nav */}
      {open && (
        <nav className="lg:hidden border-t border-[#174D38] bg-[#0B2D20] px-4 py-3 space-y-2">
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
                    ? 'bg-[#107A4B] text-white border-[#34D399]/40'
                    : 'text-[#EAF5EE] border-transparent hover:bg-[#0E3B2A]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}

          <div className="flex items-center gap-1.5 pt-2 border-t border-[#174D38]">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = appearance === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAppearance(opt.id)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold ${
                    selected
                      ? 'bg-[#107A4B] text-white border-[#34D399]/40'
                      : 'bg-[#071F16] text-[#D1EADE] border-[#174D38]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
};
