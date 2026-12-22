'use client';

import React, { useEffect, useState } from 'react';

export default function AdminPinGate({ children }: { children: React.ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (sessionStorage.getItem('drn_admin_pin_unlocked') === '1') {
        setUnlocked(true);
      }
    }
  }, []);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setChecking(true);

    try {
      const res = await fetch('/api/admin/verify-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();

      if (!res.ok || !data?.ok) {
        setError(data?.error || 'Incorrect Admin PIN.');
        setPin('');
        return;
      }

      sessionStorage.setItem('drn_admin_pin_unlocked', '1');
      setUnlocked(true);
    } catch {
      setError('Unable to verify PIN right now. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  if (unlocked) return <>{children}</>;

  return (
    <div className="min-h-screen bg-[#0b1015] text-slate-100 flex items-center justify-center p-4">
      <form
        onSubmit={handleVerify}
        className="w-full max-w-sm rounded-2xl border border-slate-800 bg-[#121921] p-6 shadow-2xl space-y-5"
      >
        <div className="text-center space-y-1.5">
          <div className="mx-auto w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 text-xl">
            🔒
          </div>
          <h1 className="text-lg font-extrabold text-white">Master Admin Lock</h1>
          <p className="text-xs text-slate-400">
            Enter your 6-digit security PIN to access DRN Digital Lab Admin.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-300">
            Admin Security PIN
          </label>
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            required
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••••"
            className="w-full rounded-lg bg-[#0b1015] border border-slate-700 px-3 py-2.5 text-center text-lg tracking-[0.4em] text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
          />
        </div>

        {error && (
          <div className="rounded-lg bg-red-950/70 border border-red-700/70 px-3 py-2 text-xs text-red-200 text-center">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={checking}
          className="w-full rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 py-2.5 text-sm font-bold text-slate-950 transition-colors"
        >
          {checking ? 'Verifying...' : 'Unlock Admin Panel'}
        </button>
      </form>
    </div>
  );
}