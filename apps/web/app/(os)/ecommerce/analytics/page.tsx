'use client';

import { useEffect, useState, useTransition } from 'react';

type Analytics = {
  summary: {
    orders: number;
    revenue: number;
    avgOrderValue: number;
    abandonedCarts: number;
    products: number;
    inventoryUnits: number;
  };
  topProducts: Array<{ title: string; qty: number; revenue: number }>;
};

export default function EcommerceAnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const res = await fetch('/api/proxy/ecommerce/analytics').then((r) => r.json());
      if (res.summary) setData(res);
      else setError(res.detail ?? 'Failed to load analytics');
    });
  }, []);

  const inr = (paise: number) =>
    (paise / 100).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Ecommerce analytics</h2>
        <p className="text-mist-200 mt-2">Online revenue, AOV, and top products.</p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}
      {data && (
        <>
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              ['Orders', String(data.summary.orders)],
              ['Revenue', inr(data.summary.revenue)],
              ['AOV', inr(data.summary.avgOrderValue)],
              ['Abandoned', String(data.summary.abandonedCarts)],
              ['Products', String(data.summary.products)],
              ['Inventory units', String(data.summary.inventoryUnits)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-ink-900/40 p-4">
                <p className="text-xs uppercase tracking-wider text-mist-200/70">{label}</p>
                <p className="font-display text-2xl text-mist-50 mt-1">{value}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <h3 className="font-medium">Top products</h3>
            {data.topProducts.map((p) => (
              <div key={p.title} className="flex justify-between rounded-xl border border-white/10 px-4 py-3">
                <p>
                  {p.title} <span className="text-mist-200 text-sm">×{p.qty}</span>
                </p>
                <p className="text-brass-300">{inr(p.revenue)}</p>
              </div>
            ))}
            {!data.topProducts.length && (
              <p className="text-sm text-mist-200">Sync orders to see product rankings.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
