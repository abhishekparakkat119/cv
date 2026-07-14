'use client';

import { useEffect, useState, useTransition } from 'react';

type Variant = { id: string; sku: string | null; price: string; inventoryQty: number };
type Product = {
  id: string;
  title: string;
  handle: string | null;
  status: string;
  productType: string | null;
  tags: string[];
  variants: Variant[];
};

export default function ProductsPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const data = await fetch('/api/proxy/ecommerce/products').then((r) => r.json());
      if (Array.isArray(data)) setItems(data);
      else setError(data.detail ?? 'Failed to load products');
    });
  }, []);

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Products</h2>
        <p className="text-mist-200 mt-2">Shopify-synced catalog for this tenant.</p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}
      <div className="space-y-3">
        {items.map((p) => (
          <div key={p.id} className="rounded-2xl border border-white/10 bg-ink-900/40 p-4">
            <div className="flex justify-between gap-4">
              <div>
                <p className="font-medium text-mist-50">{p.title}</p>
                <p className="text-xs text-mist-200/70 mt-1">
                  {p.handle} · {p.productType ?? '—'} · {p.status}
                </p>
              </div>
              <p className="text-sm text-brass-300">
                {(Number(p.variants[0]?.price ?? 0) / 100).toLocaleString('en-IN', {
                  style: 'currency',
                  currency: 'INR',
                  maximumFractionDigits: 0,
                })}
              </p>
            </div>
            <p className="text-xs text-mist-200 mt-2">
              SKUs: {p.variants.map((v) => `${v.sku ?? '—'} (${v.inventoryQty})`).join(', ')}
            </p>
          </div>
        ))}
        {!items.length && !error && <p className="text-mist-200 text-sm">No products yet — connect & sync.</p>}
      </div>
    </div>
  );
}
