'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@parakkat.os');
  const [password, setPassword] = useState('ChangeMe!123');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail ?? data.error ?? 'Login failed');
      }
      if (data.status === 'mfa_required') {
        sessionStorage.setItem('pos_mfa_token', data.mfaToken);
        router.push('/mfa');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-os-glow flex items-center justify-center px-4">
      <div className="absolute inset-0 opacity-40 pointer-events-none"
        style={{
          backgroundImage:
            'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23c4a04a\' fill-opacity=\'0.06\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")',
        }}
      />
      <section className="relative w-full max-w-md animate-rise">
        <p className="font-display text-4xl md:text-5xl text-brass-300 tracking-tight mb-2">
          Parakkat OS
        </p>
        <h1 className="text-mist-100 text-lg mb-8 font-medium">
          Sign in to the business operating system
        </h1>
        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-2xl border border-white/10 bg-ink-900/70 backdrop-blur-md p-6 shadow-[0_20px_60px_rgba(0,0,0,0.35)]"
        >
          <label className="block space-y-1.5">
            <span className="text-sm text-mist-200">Email</span>
            <input
              className="w-full rounded-xl bg-ink-950/80 border border-white/10 px-3 py-2.5 outline-none focus:border-brass-400"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              autoComplete="username"
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-mist-200">Password</span>
            <input
              className="w-full rounded-xl bg-ink-950/80 border border-white/10 px-3 py-2.5 outline-none focus:border-brass-400"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {error ? (
            <p className="text-sm text-red-300" role="alert">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-brass-500 hover:bg-brass-400 text-ink-950 font-semibold py-2.5 transition disabled:opacity-60"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="mt-6 text-sm text-mist-200/70 animate-fade">
          Seeded: admin@parakkat.os · ChangeMe!123
        </p>
      </section>
    </main>
  );
}
