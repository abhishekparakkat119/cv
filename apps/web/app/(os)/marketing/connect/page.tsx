'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Status = {
  meta: { connected: boolean; accountId?: string | null; mode?: string };
  google: { connected: boolean; accountId?: string | null; mode?: string };
  ga4?: { connected: boolean; note?: string };
  merchantCenter?: { connected: boolean; note?: string };
};

export default function MarketingConnectPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const res = await fetch('/api/proxy/marketing/status').then((r) => r.json());
      if (res.detail) setError(res.detail);
      else setStatus(res);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function connect(platform: 'meta' | 'google', e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch(`/api/proxy/marketing/${platform}/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accessToken: String(fd.get('accessToken')),
        accountId: String(fd.get('accountId')),
        mode: String(fd.get('mode') || 'demo'),
        pixelId: platform === 'meta' ? String(fd.get('pixelId') || '') || undefined : undefined,
        conversionActionId:
          platform === 'google'
            ? String(fd.get('conversionActionId') || '') || undefined
            : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail ?? 'Connect failed');
      return;
    }
    setStatus(data);
  }

  async function sync() {
    setSyncResult(null);
    const res = await fetch('/api/proxy/marketing/sync', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail ?? 'Sync failed');
      return;
    }
    setSyncResult(JSON.stringify(data));
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="font-display text-3xl">Ad platforms</h2>
        <p className="text-mist-200 mt-2">
          Connect Meta Ads (CAPI) and Google Ads (OCI / GA4 / Merchant). Use token{' '}
          <code>demo</code> for local staging.
        </p>
      </div>

      {error && <p className="text-rose-300 text-sm">{error}</p>}

      <div className="grid sm:grid-cols-2 gap-3">
        {[
          ['Meta', status?.meta],
          ['Google', status?.google],
        ].map(([label, s]) => {
          const row = s as Status['meta'] | undefined;
          return (
            <div key={String(label)} className="rounded-2xl border border-white/10 bg-ink-900/50 p-5">
              <p className="text-sm text-mist-200">{label}</p>
              <p className="font-medium mt-1">
                {row?.connected
                  ? `Connected · ${row.accountId ?? '—'} · ${row.mode ?? 'demo'}`
                  : 'Not connected'}
              </p>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={(e) => connect('meta', e)}
        className="grid gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5"
      >
        <p className="font-medium">Meta Ads</p>
        <input
          name="accountId"
          required
          defaultValue="act_demo_meta"
          placeholder="Ad account id"
          className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2"
        />
        <input
          name="accessToken"
          required
          defaultValue="demo"
          placeholder="Access token or demo"
          className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2"
        />
        <input
          name="pixelId"
          defaultValue="pixel_demo"
          placeholder="Pixel id"
          className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2"
        />
        <input type="hidden" name="mode" value="demo" />
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-brass-400/90 text-ink-950 px-4 py-2 font-medium w-fit"
        >
          Connect Meta
        </button>
      </form>

      <form
        onSubmit={(e) => connect('google', e)}
        className="grid gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5"
      >
        <p className="font-medium">Google Ads</p>
        <input
          name="accountId"
          required
          defaultValue="customers/demo-google"
          placeholder="Customer id"
          className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2"
        />
        <input
          name="accessToken"
          required
          defaultValue="demo"
          placeholder="Refresh token or demo"
          className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2"
        />
        <input
          name="conversionActionId"
          defaultValue="conversions/demo_purchase"
          placeholder="OCI conversion action"
          className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2"
        />
        <input type="hidden" name="mode" value="demo" />
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-brass-400/90 text-ink-950 px-4 py-2 font-medium w-fit"
        >
          Connect Google
        </button>
      </form>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={sync}
          className="rounded-xl border border-white/15 px-4 py-2 text-sm hover:bg-white/5"
        >
          Sync demo campaigns
        </button>
        {syncResult && <p className="text-sm text-mist-200">{syncResult}</p>}
      </div>

      {(status?.ga4 || status?.merchantCenter) && (
        <p className="text-sm text-mist-200/80">
          {status.ga4?.note} · {status.merchantCenter?.note}
        </p>
      )}
    </div>
  );
}
