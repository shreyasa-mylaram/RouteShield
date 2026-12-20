import React, { useState } from 'react';
import { Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useRouteShield } from '../../context/RouteShieldContext';

export const AdminLoginPage: React.FC = () => {
  const { loginAdmin, notify } = useRouteShield();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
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
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#00C2E8] shadow-lg shadow-cyan-500/15">
            <ShieldCheck className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-white">Admin Login</h1>
          <p className="text-xs text-slate-400">
            Sign in to review, verify, or reject submitted road hazard reports.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 block">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
              className="rg-input"
              placeholder="admin"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 block">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="rg-input"
              placeholder="Enter admin password"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="rg-btn-primary w-full py-2.5">
            <LogIn className="h-4 w-4" />
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div className="rounded-xl border border-[#21324B] bg-[#0D1626] p-3 flex items-start gap-2 text-[11px] text-slate-400">
          <Lock className="h-3.5 w-3.5 text-[#00D9FF] shrink-0 mt-0.5" />
          <span>
            Default local credentials: <code className="text-slate-200">admin</code> /{' '}
            <code className="text-slate-200">RouteShield123</code> (configurable via{' '}
            <code className="text-slate-300">RouteShield_ADMIN_USERNAME</code> and{' '}
            <code className="text-slate-300">RouteShield_ADMIN_PASSWORD</code>).
          </span>
        </div>
      </div>
    </div>
  );
};
