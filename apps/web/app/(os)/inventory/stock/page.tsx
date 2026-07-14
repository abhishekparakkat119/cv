'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Stock = {
  id: string;
  sku: string;
  title: string | null;
  onHand: number;
  reserved: number;
  available: number;
  reorderPoint: number | null;
  warehouse: { code: string; name: string };
};

export default function InventoryStockPage() {
  const [items, setItems] = useState<Stock[]>([]);
  const [warehouses, setWarehouses] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [reorder, setReorder] = useState<Array<{ sku: string; onHand: number; suggestedQty: number; severity: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const [stock, wh, sug] = await Promise.all([
        fetch('/api/proxy/inventory/stock').then((r) => r.json()),
        fetch('/api/proxy/inventory/warehouses').then((r) => r.json()),
        fetch('/api/proxy/inventory/reorder-suggestions').then((r) => r.json()),
      ]);
      if (Array.isArray(stock)) setItems(stock);
      else setError(stock.detail ?? 'Failed to load stock');
      if (Array.isArray(wh)) setWarehouses(wh);
      if (Array.isArray(sug)) setReorder(sug);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function adjust(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/inventory/movements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        warehouseId: String(fd.get('warehouseId')),
        sku: String(fd.get('sku')),
        title: String(fd.get('title') || '') || undefined,
        qtyDelta: Number(fd.get('qtyDelta')),
        reason: String(fd.get('reason')),
        unitCost: String(fd.get('unitCost') || '') || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail ?? 'Movement failed');
      return;
    }
    e.currentTarget.reset();
    load();
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Stock</h2>
        <p className="text-mist-200 mt-2">On-hand balances, adjustments, and reorder alerts.</p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}

      {!!reorder.length && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-500/5 p-4 space-y-2">
          <p className="text-sm text-amber-200">Reorder suggestions</p>
          {reorder.map((r) => (
            <p key={r.sku} className="text-sm">
              {r.sku}: on hand {r.onHand} · suggest +{r.suggestedQty} ({r.severity})
            </p>
          ))}
        </div>
      )}

      <form onSubmit={adjust} className="grid md:grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <select name="warehouseId" required className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.code} — {w.name}
            </option>
          ))}
        </select>
        <input name="sku" required placeholder="SKU" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="title" placeholder="Title" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="qtyDelta" required type="number" placeholder="Qty +/-" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <select name="reason" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="adjustment">adjustment</option>
          <option value="purchase">purchase</option>
          <option value="transfer">transfer</option>
          <option value="return">return</option>
        </select>
        <input name="unitCost" placeholder="Unit cost (paise)" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button disabled={pending} className="md:col-span-3 rounded-xl bg-brass-500/90 text-ink-950 font-medium px-4 py-2">
          Post movement
        </button>
      </form>

      <div className="space-y-2">
        {items.map((s) => (
          <div key={s.id} className="rounded-xl border border-white/10 px-4 py-3 flex justify-between gap-4">
            <div>
              <p className="font-medium">{s.sku}</p>
              <p className="text-xs text-mist-200">
                {s.title} · {s.warehouse.code}
              </p>
            </div>
            <p className="text-brass-300">
              {s.onHand} on hand · {s.available} avail
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
