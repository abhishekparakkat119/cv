'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Location = { id: string; code: string; name: string };
type Snapshot = {
  id: string;
  date: string;
  count: number;
  source: string;
  location: Location;
};

export default function FootfallPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [items, setItems] = useState<Snapshot[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const [ff, locs] = await Promise.all([
        fetch('/api/proxy/retail/footfall').then((r) => r.json()),
        fetch('/api/proxy/locations').then((r) => r.json()),
      ]);
      if (Array.isArray(ff)) setItems(ff);
      else setError(ff.detail ?? 'Failed to load footfall');
      if (Array.isArray(locs)) setLocations(locs);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/retail/footfall', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        locationId: String(fd.get('locationId')),
        date: String(fd.get('date')),
        count: Number(fd.get('count')),
        source: 'manual',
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
        <h2 className="font-display text-3xl">Footfall</h2>
        <p className="text-mist-200 mt-2">Daily visitor counts by store.</p>
      </div>
      <form onSubmit={save} className="grid md:grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <select name="locationId" required className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="">Store</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
        <input name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="count" type="number" min={0} required placeholder="Count" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button type="submit" className="md:col-span-3 rounded-xl bg-brass-500 text-ink-950 font-semibold py-2.5">Save footfall</button>
      </form>
      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
      {pending && items.length === 0 ? <p className="text-mist-200">Loading…</p> : null}
      <ul className="space-y-2">
        {items.map((s) => (
          <li key={s.id} className="rounded-xl border border-white/10 bg-ink-900/40 px-4 py-3 text-sm flex justify-between">
            <span>{s.location.name} · {new Date(s.date).toLocaleDateString('en-IN')}</span>
            <span className="text-brass-300">{s.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
