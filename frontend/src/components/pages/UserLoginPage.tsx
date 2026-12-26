import React, { useState } from 'react';
import { Eye, EyeOff, LogIn, LogOut, ShieldCheck, User, UserPlus } from 'lucide-react';
import { useRouteShield } from '../../context/RouteShieldContext';

const LAST_EMAIL_KEY = 'routeshield_last_email_v1';

export const UserLoginPage: React.FC = () => {
  const {
    currentUser,
    loginUser,
    registerUser,
    logoutUser,
    loginAdmin,
    setPage,
    notify,
  } = useRouteShield();

  const [mode, setMode] = useState<'login' | 'register' | 'admin'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(LAST_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [adminUser, setAdminUser] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const switchMode = (next: 'login' | 'register' | 'admin') => {
    setMode(next);
    setError(null);
    setShowPassword(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'admin') {
        await loginAdmin(adminUser.trim(), password);
        notify('success', 'Signed in to Admin Dashboard.');
        setPage('admin');
      } else if (mode === 'register') {
        const cleanEmail = email.trim();
        await registerUser(name.trim(), cleanEmail, password);
        try {
          localStorage.setItem(LAST_EMAIL_KEY, cleanEmail);
        } catch {
          // ignore storage errors
        }
        notify('success', 'Account saved! You can sign in with these credentials anytime.');
        setPage('map');
      } else {
        const cleanEmail = email.trim();
        await loginUser(cleanEmail, password);
        try {
          localStorage.setItem(LAST_EMAIL_KEY, cleanEmail);
        } catch {
          // ignore storage errors
        }
        notify('success', 'Welcome back!');
        setPage('map');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  if (currentUser && mode !== 'admin') {
    return (
      <div className="max-w-md mx-auto pt-8">
        <div className="rg-card p-6 sm:p-7 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--rs-safe-bg)] border border-[#107A4B]/40 text-[var(--rs-safe)]">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--rs-text)]">{currentUser.name}</h1>
            <p className="text-xs text-[var(--rs-text-secondary)] mt-1">{currentUser.email}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => setPage('map')} className="rg-btn-primary text-xs">
              Back to Map
            </button>
            <button
              type="button"
              onClick={async () => {
                await logoutUser();
                notify('info', 'Signed out.');
              }}
              className="rg-btn-secondary text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto pt-8">
      <div className="rg-card p-6 sm:p-7 space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B2D20] to-[#107A4B] shadow-md">
            {mode === 'admin' ? (
              <ShieldCheck className="h-6 w-6 text-white" />
            ) : mode === 'login' ? (
              <LogIn className="h-6 w-6 text-white" />
            ) : (
              <UserPlus className="h-6 w-6 text-white" />
            )}
          </div>
          <h1 className="text-xl font-bold text-[var(--rs-text)]">
            {mode === 'admin'
              ? 'Admin Login'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </h1>
          <p className="text-xs text-[var(--rs-text-secondary)]">
            {mode === 'admin'
              ? 'Review reported road hazards and update their status.'
              : mode === 'register'
              ? 'Your account is stored securely in the backend so you can sign in anytime.'
              : 'Sign in with your saved account to access RouteShield.'}
          </p>
        </div>

        {/* 3 Options: Sign In | Sign Up | Admin Login */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--rs-surface-muted)] p-1 border border-[var(--rs-border)]">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-[#107A4B] text-white shadow-sm'
                : 'text-[var(--rs-text-secondary)] hover:text-[var(--rs-text)]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === 'register'
                ? 'bg-[#107A4B] text-white shadow-sm'
                : 'text-[var(--rs-text-secondary)] hover:text-[var(--rs-text)]'
            }`}
          >
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => switchMode('admin')}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === 'admin'
                ? 'bg-[#DC2626] text-white shadow-sm'
                : 'text-[var(--rs-text-secondary)] hover:text-[var(--rs-text)]'
            }`}
          >
            Admin Login
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'admin' ? (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--rs-text)] block">
                Admin Username
              </label>
              <input
                type="text"
                name="username"
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value)}
                required
                autoComplete="username"
                className="rg-input"
                placeholder="admin"
              />
            </div>
          ) : (
            <>
              {mode === 'register' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--rs-text)] block">
                    Full Name
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                    autoComplete="name"
                    className="rg-input"
                    placeholder="Your name"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--rs-text)] block">Email</label>
                <input
                  type="email"
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete={mode === 'login' ? 'username' : 'email'}
                  className="rg-input"
                  placeholder="you@example.com"
                />
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--rs-text)] block">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === 'register' ? 6 : 1}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                className="rg-input pr-11"
                placeholder={mode === 'admin' ? 'Enter admin password' : 'Enter password'}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--rs-text-muted)] hover:text-[#107A4B] focus:outline-none"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[#DC2626] bg-[var(--rs-critical-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--rs-critical)]">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="rg-btn-primary w-full py-2.5">
            {mode === 'admin' ? (
              <ShieldCheck className="h-4 w-4" />
            ) : mode === 'login' ? (
              <LogIn className="h-4 w-4" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {loading
              ? 'Please wait…'
              : mode === 'admin'
              ? 'Sign In as Admin'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
