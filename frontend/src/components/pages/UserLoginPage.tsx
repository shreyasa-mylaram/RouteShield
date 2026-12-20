import React, { useState } from 'react';
import { LogIn, LogOut, ShieldCheck, User, UserPlus } from 'lucide-react';
import { useRouteShield } from '../../context/RouteShieldContext';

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
  const [email, setEmail] = useState('');
  const [adminUser, setAdminUser] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
        await registerUser(name.trim(), email.trim(), password);
        notify('success', 'Account created! You are now signed in.');
        setPage('map');
      } else {
        await loginUser(email.trim(), password);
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
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] border border-[#86EFAC] text-[#14532D]">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#14532D]">{currentUser.name}</h1>
            <p className="text-xs text-[#14532D]/70 mt-1">{currentUser.email}</p>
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
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#14532D] to-[#22C55E] shadow-md">
            {mode === 'admin' ? (
              <ShieldCheck className="h-6 w-6 text-white" />
            ) : mode === 'login' ? (
              <LogIn className="h-6 w-6 text-white" />
            ) : (
              <UserPlus className="h-6 w-6 text-white" />
            )}
          </div>
          <h1 className="text-xl font-bold text-[#14532D]">
            {mode === 'admin'
              ? 'Admin Login'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </h1>
          <p className="text-xs text-[#14532D]/75">
            {mode === 'admin'
              ? 'Review reported road hazards and update their status.'
              : 'Sign in as a driver or reporter to access your account.'}
          </p>
        </div>

        {/* 3 Options: Sign In | Sign Up | Admin Login */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#ECFCCB] p-1 border border-[#A3E635]/60">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === 'login' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#3F6212]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === 'register' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#3F6212]'
            }`}
          >
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('admin');
              setError(null);
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === 'admin' ? 'bg-white text-[#991B1B] shadow-sm' : 'text-[#3F6212]'
            }`}
          >
            Admin Login
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'admin' ? (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#14532D] block">Admin Username</label>
              <input
                type="text"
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
                  <label className="text-xs font-semibold text-[#14532D] block">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                    className="rg-input"
                    placeholder="Your name"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#14532D] block">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="rg-input"
                  placeholder="you@example.com"
                />
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#14532D] block">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === 'register' ? 6 : 1}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              className="rg-input"
              placeholder={mode === 'admin' ? 'Enter admin password' : 'Enter password'}
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 font-medium">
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
