'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Location = { id: string; code: string; name: string };
type Customer = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  mobile: string | null;
};
type WalkIn = {
  id: string;
  arrivedAt: string;
  purpose: string | null;
  converted: boolean;
  location: Location;
  customer: Customer | null;
  salesperson: { name: string } | null;
};

export default function WalkInsPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [items, setItems] = useState<WalkIn[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const [w, locs, cust] = await Promise.all([
        fetch('/api/proxy/retail/walk-ins').then((r) => r.json()),
        fetch('/api/proxy/locations').then((r) => r.json()),
        fetch('/api/proxy/crm/customers?limit=50').then((r) => r.json()),
      ]);
      if (Array.isArray(w)) setItems(w);
      else setError(w.detail ?? 'Failed to load walk-ins');
      if (Array.isArray(locs)) setLocations(locs);
      setCustomers(cust.items ?? []);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/retail/walk-ins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        locationId: String(fd.get('locationId')),
        customerId: String(fd.get('customerId') || '') || undefined,
        purpose: String(fd.get('purpose') || '') || undefined,
        notes: String(fd.get('notes') || '') || undefined,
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
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Walk-ins</h2>
        <p className="text-mist-200 mt-2">Capture store visits and link to customers.</p>
      </div>

      <form
        onSubmit={create}
        className="grid md:grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5"
      >
        <select name="locationId" required className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="">Store</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <select name="customerId" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="">Customer (optional)</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {[c.firstName, c.lastName].filter(Boolean).join(' ')} {c.mobile}
            </option>
          ))}
        </select>
        <input name="purpose" placeholder="Purpose" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="notes" placeholder="Notes" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button type="submit" className="md:col-span-2 rounded-xl bg-brass-500 text-ink-950 font-semibold py-2.5">
          Log walk-in
        </button>
      </form>

      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
      {pending && items.length === 0 ? <p className="text-mist-200">Loading…</p> : null}

      <ul className="space-y-2">
        {items.map((w) => (
          <li key={w.id} className="rounded-2xl border border-white/10 bg-ink-900/40 p-4 text-sm flex justify-between gap-3">
            <div>
              <p className="font-medium">
                {w.location.name} · {new Date(w.arrivedAt).toLocaleString('en-IN')}
              </p>
              <p className="text-mist-200/80 mt-1">
                {w.customer
                  ? [w.customer.firstName, w.customer.lastName].filter(Boolean).join(' ')
                  : 'Anonymous'}
                {w.purpose ? ` · ${w.purpose}` : ''}
                {w.salesperson ? ` · ${w.salesperson.name}` : ''}
              </p>
            </div>
            <span className={w.converted ? 'text-emerald-300' : 'text-mist-200'}>
              {w.converted ? 'Converted' : 'Open'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
