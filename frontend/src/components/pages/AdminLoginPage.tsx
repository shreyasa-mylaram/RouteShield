import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useRouteShield } from '../../context/RouteShieldContext';

export const AdminLoginPage: React.FC = () => {
  const { loginAdmin, notify } = useRouteShield();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await loginAdmin(username.trim(), password);
      notify('success', 'Signed in to Admin Dashboard.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto pt-8">
      <div className="rg-card p-6 sm:p-7 space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B2D20] to-[#107A4B] shadow-md">
            <ShieldCheck className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-[var(--rs-text)]">Admin Login</h1>
          <p className="text-xs text-[var(--rs-text-secondary)]">
            Sign in to review, verify, or reject submitted road hazard reports.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--rs-text)] block">Username</label>
            <input
              type="text"
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
              className="rg-input"
              placeholder="admin"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--rs-text)] block">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="rg-input pr-11"
                placeholder="Enter admin password"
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
            <LogIn className="h-4 w-4" />
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div className="rounded-xl border border-[var(--rs-border)] bg-[var(--rs-surface-muted)] p-3 flex items-start gap-2 text-[11px] text-[var(--rs-text-secondary)]">
          <Lock className="h-3.5 w-3.5 text-[#107A4B] shrink-0 mt-0.5" />
          <span>
            Default local credentials: <code className="font-semibold text-[var(--rs-text)]">admin</code> /{' '}
            <code className="font-semibold text-[var(--rs-text)]">RouteShield123</code> (configurable via{' '}
            <code>RouteShield_ADMIN_USERNAME</code> and <code>RouteShield_ADMIN_PASSWORD</code>).
          </span>
        </div>
      </div>
    </div>
  );
};
