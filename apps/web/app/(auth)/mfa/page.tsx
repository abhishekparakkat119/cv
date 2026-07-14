'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function MfaPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const mfaToken = sessionStorage.getItem('pos_mfa_token');
      if (!mfaToken) {
        router.push('/login');
        return;
      }
      const res = await fetch('/api/auth/mfa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mfaToken, code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail ?? data.error ?? 'MFA failed');
      sessionStorage.removeItem('pos_mfa_token');
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'MFA failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-os-glow flex items-center justify-center px-4">
      <section className="w-full max-w-md animate-rise">
        <p className="font-display text-4xl text-brass-300 mb-2">Parakkat OS</p>
        <h1 className="text-mist-100 text-lg mb-8">Enter your authenticator code</h1>
        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-2xl border border-white/10 bg-ink-900/70 p-6"
        >
          <input
            className="w-full rounded-xl bg-ink-950/80 border border-white/10 px-3 py-2.5 tracking-[0.4em] text-center text-lg outline-none focus:border-brass-400"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            maxLength={8}
            required
          />
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-brass-500 hover:bg-brass-400 text-ink-950 font-semibold py-2.5"
          >
            {loading ? 'Verifying…' : 'Verify'}
          </button>
        </form>
      </section>
    </main>
  );
}
