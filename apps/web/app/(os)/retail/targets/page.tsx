'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Location = { id: string; code: string; name: string };
type Target = {
  id: string;
  periodType: string;
  periodStart: string;
  targetAmount: string;
  location: Location | null;
  user: { name: string } | null;
};

export default function TargetsPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [items, setItems] = useState<Target[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const [tg, locs] = await Promise.all([
        fetch('/api/proxy/retail/targets').then((r) => r.json()),
        fetch('/api/proxy/locations').then((r) => r.json()),
      ]);
      if (Array.isArray(tg)) setItems(tg);
      else setError(tg.detail ?? 'Failed to load targets');
      if (Array.isArray(locs)) setLocations(locs);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const rupees = Number(fd.get('targetAmount'));
    const res = await fetch('/api/proxy/retail/targets', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        locationId: String(fd.get('locationId')),
        periodType: String(fd.get('periodType')),
        periodStart: String(fd.get('periodStart')),
        targetAmount: String(Math.round(rupees * 100)),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail ?? 'Save failed');
      return;
    }
    load();
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="font-display text-3xl">Sales targets</h2>
        <p className="text-mist-200 mt-2">Daily and monthly store targets.</p>
      </div>
      <form onSubmit={save} className="grid md:grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <select name="locationId" required className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="">Store</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
        <select name="periodType" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="daily">Daily</option>
          <option value="monthly">Monthly</option>
        </select>
        <input name="periodStart" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="targetAmount" type="number" min={1} required placeholder="Target ₹" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button type="submit" className="md:col-span-2 rounded-xl bg-brass-500 text-ink-950 font-semibold py-2.5">Save target</button>
      </form>
      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
      {pending && items.length === 0 ? <p className="text-mist-200">Loading…</p> : null}
      <ul className="space-y-2">
        {items.map((t) => (
          <li key={t.id} className="rounded-xl border border-white/10 bg-ink-900/40 px-4 py-3 text-sm flex justify-between">
            <span>
              {t.location?.name ?? 'Tenant'} · {t.periodType} ·{' '}
              {new Date(t.periodStart).toLocaleDateString('en-IN')}
            </span>
            <span className="text-brass-300">
              ₹{(Number(t.targetAmount) / 100).toLocaleString('en-IN')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
