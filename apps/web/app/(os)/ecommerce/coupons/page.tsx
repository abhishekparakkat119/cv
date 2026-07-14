'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Coupon = {
  id: string;
  code: string;
  title: string | null;
  discountType: string;
  value: string;
  status: string;
};

export default function CouponsPage() {
  const [items, setItems] = useState<Coupon[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const data = await fetch('/api/proxy/ecommerce/coupons').then((r) => r.json());
      if (Array.isArray(data)) setItems(data);
      else setError(data.detail ?? 'Failed to load coupons');
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/ecommerce/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: String(fd.get('code')),
        title: String(fd.get('title') || '') || undefined,
        discountType: String(fd.get('discountType')),
        value: String(fd.get('value')),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail ?? 'Create failed');
      return;
    }
    e.currentTarget.reset();
    load();
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-3xl">Coupons</h2>
        <p className="text-mist-200 mt-2">Discounts synced from Shopify or created locally.</p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}

      <form onSubmit={create} className="grid md:grid-cols-4 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <input name="code" required placeholder="CODE" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="title" placeholder="Title" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <select name="discountType" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="percentage">percentage</option>
          <option value="fixed_amount">fixed_amount (paise)</option>
        </select>
        <input name="value" required placeholder="10" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button disabled={pending} className="md:col-span-4 rounded-xl bg-brass-500/90 text-ink-950 font-medium px-4 py-2">
          Create coupon
        </button>
      </form>

      <div className="space-y-2">
        {items.map((c) => (
          <div key={c.id} className="rounded-xl border border-white/10 px-4 py-3 flex justify-between">
            <div>
              <p className="font-medium">{c.code}</p>
              <p className="text-xs text-mist-200">{c.title} · {c.discountType} · {c.status}</p>
            </div>
            <p className="text-brass-300">{c.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
