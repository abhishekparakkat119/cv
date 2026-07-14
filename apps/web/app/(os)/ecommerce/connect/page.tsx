'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Status = {
  connected: boolean;
  shopDomain?: string | null;
  mode?: string;
  status?: string;
};

export default function ShopifyConnectPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const res = await fetch('/api/proxy/ecommerce/shopify/status').then((r) => r.json());
      if (res.detail) setError(res.detail);
      else setStatus(res);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function connect(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/ecommerce/shopify/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shopDomain: String(fd.get('shopDomain')),
        accessToken: String(fd.get('accessToken')),
        webhookSecret: String(fd.get('webhookSecret')),
        mode: String(fd.get('mode') || 'demo'),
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
    const res = await fetch('/api/proxy/ecommerce/sync/trigger', { method: 'POST' });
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
        <h2 className="font-display text-3xl">Shopify connect</h2>
        <p className="text-mist-200 mt-2">
          Store Admin API token + webhook secret. Use mode <code>demo</code> with token{' '}
          <code>demo</code> for local sync without a live shop.
        </p>
      </div>

      {error && <p className="text-rose-300 text-sm">{error}</p>}

      <div className="rounded-2xl border border-white/10 bg-ink-900/50 p-5 space-y-2">
        <p className="text-sm text-mist-200">Connection</p>
        <p className="font-medium">
          {status?.connected
            ? `Connected · ${status.shopDomain} · ${status.mode}`
            : 'Not connected'}
        </p>
      </div>

      <form onSubmit={connect} className="grid gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <input
          name="shopDomain"
          required
          placeholder="parakkat-jewels.myshopify.com"
          defaultValue="parakkat-jewels.myshopify.com"
          className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2"
        />
        <input
          name="accessToken"
          required
          placeholder="shpat_… or demo"
          defaultValue="demo"
          className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2"
        />
        <input
          name="webhookSecret"
          required
          placeholder="webhook secret"
          defaultValue="demo_webhook_secret"
          className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2"
        />
        <select name="mode" defaultValue="demo" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="demo">demo</option>
          <option value="live">live</option>
        </select>
        <button
          disabled={pending}
          className="rounded-xl bg-brass-500/90 text-ink-950 font-medium px-4 py-2 hover:bg-brass-400 transition"
        >
          Save connection
        </button>
      </form>

      {status?.connected && (
        <div className="space-y-3">
          <button
            onClick={sync}
            className="rounded-xl border border-brass-400/40 px-4 py-2 text-brass-200 hover:bg-white/5"
          >
            Trigger backfill sync
          </button>
          {syncResult && (
            <pre className="text-xs text-mist-200 overflow-auto rounded-xl bg-ink-950 p-3 border border-white/10">
              {syncResult}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
