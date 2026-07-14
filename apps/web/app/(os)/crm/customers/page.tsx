'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState, useTransition } from 'react';

type Customer = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  mobile: string | null;
  email: string | null;
  loyaltyPoints: number;
  lifetimeValue: string;
  salesperson?: { name: string } | null;
  location?: { name: string } | null;
};

export default function CustomersPage() {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Customer[]>([]);
  const [engine, setEngine] = useState<string>('postgres');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [showCreate, setShowCreate] = useState(false);

  function load(search = q) {
    startTransition(async () => {
      setError(null);
      const res = await fetch(
        `/api/proxy/crm/customers?q=${encodeURIComponent(search)}&limit=50`,
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? 'Failed to load customers');
        return;
      }
      setItems(data.items ?? []);
      setEngine(data.searchEngine ?? 'postgres');
    });
  }

  useEffect(() => {
    load('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      firstName: String(fd.get('firstName') || ''),
      lastName: String(fd.get('lastName') || ''),
      mobile: String(fd.get('mobile') || ''),
      email: String(fd.get('email') || '') || undefined,
      notes: String(fd.get('notes') || '') || undefined,
      consentWhatsapp: true,
    };
    const res = await fetch('/api/proxy/crm/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail ?? 'Create failed');
      return;
    }
    setShowCreate(false);
    load(q);
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl">Customers</h2>
          <p className="text-mist-200 mt-2">
            Unified profiles across offline + online. Search via {engine}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="rounded-xl bg-brass-500 text-ink-950 font-semibold px-4 py-2.5"
        >
          {showCreate ? 'Close' : 'New customer'}
        </button>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          load(q);
        }}
      >
        <input
          className="flex-1 rounded-xl bg-ink-900/70 border border-white/10 px-3 py-2.5"
          placeholder="Search name, mobile, email…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-white/10 px-4 py-2.5"
        >
          {pending ? 'Searching…' : 'Search'}
        </button>
      </form>

      {showCreate ? (
        <form
          onSubmit={onCreate}
          className="grid md:grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5"
        >
          <input name="firstName" placeholder="First name" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" required />
          <input name="lastName" placeholder="Last name" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
          <input name="mobile" placeholder="Mobile (+91…)" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" required />
          <input name="email" placeholder="Email" type="email" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
          <input name="notes" placeholder="Notes" className="md:col-span-2 rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
          <button type="submit" className="md:col-span-2 rounded-xl bg-brass-500 text-ink-950 font-semibold py-2.5">
            Create customer
          </button>
        </form>
      ) : null}

      {error ? <p className="text-red-300 text-sm">{error}</p> : null}

      <div className="rounded-2xl border border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-ink-900/80 text-left text-mist-200/70">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Mobile</th>
              <th className="px-4 py-3">Store</th>
              <th className="px-4 py-3">LTV (₹)</th>
              <th className="px-4 py-3">Points</th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="border-t border-white/5 hover:bg-white/[0.03]">
                <td className="px-4 py-3">
                  <Link href={`/crm/customers/${c.id}`} className="text-brass-300 hover:text-brass-400">
                    {[c.firstName, c.lastName].filter(Boolean).join(' ') || 'Unnamed'}
                  </Link>
                </td>
                <td className="px-4 py-3 text-mist-200">{c.mobile ?? '—'}</td>
                <td className="px-4 py-3 text-mist-200">{c.location?.name ?? '—'}</td>
                <td className="px-4 py-3">
                  {(Number(c.lifetimeValue) / 100).toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3">{c.loyaltyPoints}</td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-mist-200/70">
                  No customers found
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
