'use client';

import { useEffect, useState, useTransition } from 'react';

type Cart = {
  id: string;
  email: string | null;
  mobile: string | null;
  cartTotal: string;
  itemCount: number;
  abandonedAt: string;
};

export default function AbandonedCartsPage() {
  const [items, setItems] = useState<Cart[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const data = await fetch('/api/proxy/ecommerce/abandoned-carts').then((r) => r.json());
      if (Array.isArray(data)) setItems(data);
      else setError(data.detail ?? 'Failed to load carts');
    });
  }, []);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-3xl">Abandoned carts</h2>
        <p className="text-mist-200 mt-2">Checkouts waiting for recovery journeys.</p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}
      <div className="space-y-3">
        {items.map((c) => (
          <div key={c.id} className="rounded-2xl border border-white/10 bg-ink-900/40 p-4 flex justify-between">
            <div>
              <p className="font-medium">{c.email ?? c.mobile ?? 'Unknown'}</p>
              <p className="text-xs text-mist-200 mt-1">
                {c.itemCount} items · {new Date(c.abandonedAt).toLocaleString()}
              </p>
            </div>
            <p className="text-brass-300">
              {(Number(c.cartTotal) / 100).toLocaleString('en-IN', {
                style: 'currency',
                currency: 'INR',
                maximumFractionDigits: 0,
              })}
            </p>
          </div>
        ))}
        {!items.length && !error && <p className="text-mist-200 text-sm">No abandoned carts.</p>}
      </div>
    </div>
  );
}
