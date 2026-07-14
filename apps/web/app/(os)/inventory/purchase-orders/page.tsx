'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Vendor = { id: string; name: string; status: string };
type Po = {
  id: string;
  poNumber: string;
  status: string;
  grandTotal: string;
  vendor: { name: string };
  warehouse: { code: string } | null;
};

export default function PurchaseOrdersPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [warehouses, setWarehouses] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [pos, setPos] = useState<Po[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const [v, w, p] = await Promise.all([
        fetch('/api/proxy/inventory/vendors').then((r) => r.json()),
        fetch('/api/proxy/inventory/warehouses').then((r) => r.json()),
        fetch('/api/proxy/inventory/purchase-orders').then((r) => r.json()),
      ]);
      if (Array.isArray(v)) setVendors(v);
      if (Array.isArray(w)) setWarehouses(w);
      if (Array.isArray(p)) setPos(p);
      else setError(p.detail ?? 'Failed to load POs');
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function createVendor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/inventory/vendors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: String(fd.get('name')) }),
    });
    if (!res.ok) {
      setError((await res.json()).detail ?? 'Vendor create failed');
      return;
    }
    e.currentTarget.reset();
    load();
  }

  async function createPo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/inventory/purchase-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vendorId: String(fd.get('vendorId')),
        warehouseId: String(fd.get('warehouseId')),
        lines: [
          {
            sku: String(fd.get('sku')),
            title: String(fd.get('title') || '') || undefined,
            qtyOrdered: Number(fd.get('qty')),
            unitCost: String(fd.get('unitCost')),
          },
        ],
      }),
    });
    if (!res.ok) {
      setError((await res.json()).detail ?? 'PO create failed');
      return;
    }
    e.currentTarget.reset();
    load();
  }

  async function receive(id: string) {
    const res = await fetch(`/api/proxy/inventory/purchase-orders/${id}/receive`, {
      method: 'POST',
    });
    if (!res.ok) {
      setError((await res.json()).detail ?? 'Receive failed');
      return;
    }
    load();
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Vendors & POs</h2>
        <p className="text-mist-200 mt-2">Create purchase orders and receive stock into warehouses.</p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}

      <form onSubmit={createVendor} className="flex gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-4">
        <input name="name" required placeholder="Vendor name" className="flex-1 rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button disabled={pending} className="rounded-xl bg-brass-500/90 text-ink-950 px-4 py-2 font-medium">
          Add vendor
        </button>
      </form>

      <form onSubmit={createPo} className="grid md:grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <select name="vendorId" required className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          {vendors.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <select name="warehouseId" required className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.code}
            </option>
          ))}
        </select>
        <input name="sku" required placeholder="SKU" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="title" placeholder="Title" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="qty" required type="number" min={1} placeholder="Qty" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="unitCost" required placeholder="Unit cost paise" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button disabled={pending} className="md:col-span-3 rounded-xl bg-brass-500/90 text-ink-950 font-medium px-4 py-2">
          Create PO
        </button>
      </form>

      <div className="space-y-2">
        {pos.map((p) => (
          <div key={p.id} className="rounded-xl border border-white/10 px-4 py-3 flex justify-between items-center gap-4">
            <div>
              <p className="font-medium">
                {p.poNumber} · {p.vendor.name}
              </p>
              <p className="text-xs text-mist-200">
                {p.status} · {p.warehouse?.code} · {(Number(p.grandTotal) / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}
              </p>
            </div>
            {p.status !== 'received' && p.status !== 'cancelled' && (
              <button onClick={() => receive(p.id)} className="text-sm rounded-lg border border-brass-400/40 px-3 py-1 text-brass-200">
                Receive
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
