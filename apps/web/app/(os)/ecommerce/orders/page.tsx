'use client';

import { useEffect, useState, useTransition } from 'react';

type Order = {
  id: string;
  orderNumber: string | null;
  email: string | null;
  grandTotal: string;
  financialStatus: string | null;
  placedAt: string | null;
  customer: { firstName: string | null; lastName: string | null } | null;
  lines: Array<{ title: string; qty: number }>;
};

export default function OrdersPage() {
  const [items, setItems] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const data = await fetch('/api/proxy/ecommerce/orders').then((r) => r.json());
      if (Array.isArray(data)) setItems(data);
      else setError(data.detail ?? 'Failed to load orders');
    });
  }, []);

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Orders</h2>
        <p className="text-mist-200 mt-2">Online orders mirrored from Shopify into CRM LTV + KPIs.</p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}
      <div className="space-y-3">
        {items.map((o) => (
          <div key={o.id} className="rounded-2xl border border-white/10 bg-ink-900/40 p-4 flex justify-between gap-4">
            <div>
              <p className="font-medium">{o.orderNumber ?? o.id.slice(0, 8)}</p>
              <p className="text-xs text-mist-200 mt-1">
                {o.customer
                  ? `${o.customer.firstName ?? ''} ${o.customer.lastName ?? ''}`.trim()
                  : o.email}{' '}
                · {o.financialStatus} · {o.lines.map((l) => `${l.title} ×${l.qty}`).join(', ')}
              </p>
            </div>
            <p className="text-brass-300">
              {(Number(o.grandTotal) / 100).toLocaleString('en-IN', {
                style: 'currency',
                currency: 'INR',
                maximumFractionDigits: 0,
              })}
            </p>
          </div>
        ))}
        {!items.length && !error && <p className="text-mist-200 text-sm">No orders yet.</p>}
      </div>
    </div>
  );
}
