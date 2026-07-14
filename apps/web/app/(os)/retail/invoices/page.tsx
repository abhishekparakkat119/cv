'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Location = { id: string; code: string; name: string };
type Customer = { id: string; firstName: string | null; lastName: string | null; mobile: string | null };
type WalkIn = { id: string; converted: boolean; location: Location; customer: Customer | null };
type Invoice = {
  id: string;
  invoiceNumber: string;
  issuedAt: string;
  grandTotal: string;
  location: Location;
  customer: Customer | null;
  salesperson: { name: string } | null;
};

function paise(rupees: string) {
  const n = Number(rupees);
  if (!Number.isFinite(n)) return '0';
  return String(Math.round(n * 100));
}

export default function InvoicesPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [walkIns, setWalkIns] = useState<WalkIn[]>([]);
  const [items, setItems] = useState<Invoice[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const [inv, locs, cust, walks] = await Promise.all([
        fetch('/api/proxy/retail/invoices').then((r) => r.json()),
        fetch('/api/proxy/locations').then((r) => r.json()),
        fetch('/api/proxy/crm/customers?limit=50').then((r) => r.json()),
        fetch('/api/proxy/retail/walk-ins').then((r) => r.json()),
      ]);
      if (Array.isArray(inv)) setItems(inv);
      else setError(inv.detail ?? 'Failed to load invoices');
      if (Array.isArray(locs)) setLocations(locs);
      setCustomers(cust.items ?? []);
      if (Array.isArray(walks)) setWalkIns(walks.filter((w: WalkIn) => !w.converted));
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      locationId: String(fd.get('locationId')),
      customerId: String(fd.get('customerId') || '') || undefined,
      walkInId: String(fd.get('walkInId') || '') || undefined,
      notes: String(fd.get('notes') || '') || undefined,
      lines: [
        {
          sku: String(fd.get('sku') || 'SKU-DEMO'),
          title: String(fd.get('title')),
          qty: Number(fd.get('qty') || 1),
          unitPrice: paise(String(fd.get('unitPrice') || '0')),
          discount: paise(String(fd.get('discount') || '0')),
          tax: paise(String(fd.get('tax') || '0')),
        },
      ],
    };
    const res = await fetch('/api/proxy/retail/invoices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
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
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Invoices</h2>
        <p className="text-mist-200 mt-2">
          Issue store invoices — updates CRM LTV and deducts floor stock.
        </p>
      </div>

      <form onSubmit={create} className="grid md:grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <select name="locationId" required className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="">Store</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
        <select name="customerId" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="">Customer</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {[c.firstName, c.lastName].filter(Boolean).join(' ')} {c.mobile}
            </option>
          ))}
        </select>
        <select name="walkInId" className="md:col-span-2 rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="">Link walk-in (optional)</option>
          {walkIns.map((w) => (
            <option key={w.id} value={w.id}>
              {w.location.name} · {w.customer ? [w.customer.firstName, w.customer.lastName].filter(Boolean).join(' ') : 'Anonymous'}
            </option>
          ))}
        </select>
        <input name="sku" placeholder="SKU" defaultValue="BRIDAL-NG-01" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="title" required placeholder="Item title" defaultValue="Rose-gold bridal necklace" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="qty" type="number" min={1} defaultValue={1} className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="unitPrice" required placeholder="Unit price ₹" defaultValue="185000" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="discount" placeholder="Discount ₹" defaultValue="0" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="tax" placeholder="Tax ₹" defaultValue="5550" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="notes" placeholder="Notes" className="md:col-span-2 rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button type="submit" className="md:col-span-2 rounded-xl bg-brass-500 text-ink-950 font-semibold py-2.5">
          Issue invoice
        </button>
      </form>

      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
      {pending && items.length === 0 ? <p className="text-mist-200">Loading…</p> : null}

      <ul className="space-y-2">
        {items.map((inv) => (
          <li key={inv.id} className="rounded-2xl border border-white/10 bg-ink-900/40 p-4 text-sm flex justify-between">
            <div>
              <p className="font-medium">{inv.invoiceNumber} · {inv.location.name}</p>
              <p className="text-mist-200/80 mt-1">
                {inv.customer
                  ? [inv.customer.firstName, inv.customer.lastName].filter(Boolean).join(' ')
                  : 'Walk-in sale'}
                {' · '}
                {new Date(inv.issuedAt).toLocaleString('en-IN')}
                {inv.salesperson ? ` · ${inv.salesperson.name}` : ''}
              </p>
            </div>
            <p className="text-brass-300 font-medium">
              ₹{(Number(inv.grandTotal) / 100).toLocaleString('en-IN')}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
