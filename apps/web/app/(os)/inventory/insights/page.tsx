'use client';

import { useEffect, useState, useTransition } from 'react';

type Ageing = {
  buckets: Record<string, { qty: number; value: number }>;
  items: Array<{ sku: string; onHand: number; bucket: string; value: number }>;
};

type Forecast = Array<{
  sku: string;
  onHand: number;
  soldLast30Days: number;
  daysOfCover: number | null;
  forecastNote: string;
}>;

export default function InventoryInsightsPage() {
  const [ageing, setAgeing] = useState<Ageing | null>(null);
  const [forecast, setForecast] = useState<Forecast>([]);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const [a, f] = await Promise.all([
        fetch('/api/proxy/inventory/ageing').then((r) => r.json()),
        fetch('/api/proxy/inventory/forecast').then((r) => r.json()),
      ]);
      if (a.buckets) setAgeing(a);
      else setError(a.detail ?? 'Failed to load ageing');
      if (Array.isArray(f)) setForecast(f);
    });
  }, []);

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Ageing & forecast</h2>
        <p className="text-mist-200 mt-2">Stock age buckets and stub days-of-cover forecast.</p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}

      {ageing && (
        <div className="grid sm:grid-cols-4 gap-3">
          {Object.entries(ageing.buckets).map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-white/10 bg-ink-900/40 p-4">
              <p className="text-xs uppercase tracking-wider text-mist-200/70">{k} days</p>
              <p className="font-display text-xl mt-1">{v.qty} pcs</p>
              <p className="text-xs text-mist-200 mt-1">
                {(v.value / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-medium">Forecast</h3>
        {forecast.map((f) => (
          <div key={f.sku} className="rounded-xl border border-white/10 px-4 py-3 flex justify-between">
            <div>
              <p className="font-medium">{f.sku}</p>
              <p className="text-xs text-mist-200">
                sold 30d {f.soldLast30Days} · cover {f.daysOfCover ?? '—'} days
              </p>
            </div>
            <p className="text-sm text-brass-300">{f.forecastNote}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
