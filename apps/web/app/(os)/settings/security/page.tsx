'use client';

import { FormEvent, useState } from 'react';

export default function SecuritySettingsPage() {
  const [secret, setSecret] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setup() {
    setError(null);
    setMessage(null);
    const res = await fetch('/api/proxy/security/mfa/setup', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail ?? 'Setup failed');
      return;
    }
    setSecret(data.secret);
    setQr(data.qrCodeDataUrl);
  }

  async function confirm(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/proxy/security/mfa/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail ?? 'Confirm failed');
      return;
    }
    setMessage('MFA enabled successfully.');
    setSecret(null);
    setQr(null);
  }

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <h2 className="font-display text-3xl">Security · MFA</h2>
        <p className="text-mist-200 mt-2">
          TOTP authenticator enrollment. Required for super_admin, tenant_admin, and finance.
        </p>
      </div>

      <button
        type="button"
        onClick={setup}
        className="rounded-xl bg-brass-500 text-ink-950 font-semibold px-4 py-2.5"
      >
        Begin MFA setup
      </button>

      {qr ? (
        <div className="rounded-2xl border border-white/10 bg-ink-900/50 p-5 space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="MFA QR code" className="mx-auto rounded-lg bg-white p-2" />
          <p className="text-xs break-all text-mist-200/80">Secret: {secret}</p>
          <form onSubmit={confirm} className="flex gap-2">
            <input
              className="flex-1 rounded-xl bg-ink-950 border border-white/10 px-3 py-2"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="6-digit code"
              required
            />
            <button type="submit" className="rounded-xl bg-white/10 px-4 py-2">
              Confirm
            </button>
          </form>
        </div>
      ) : null}

      {message ? <p className="text-emerald-300 text-sm">{message}</p> : null}
      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
    </div>
  );
}
