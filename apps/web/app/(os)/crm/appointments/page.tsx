'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Appointment = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  channel: string | null;
  notes: string | null;
  customer: { firstName: string | null; lastName: string | null; mobile: string | null } | null;
  location: { name: string } | null;
};

export default function AppointmentsPage() {
  const [items, setItems] = useState<Appointment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const res = await fetch('/api/proxy/crm/appointments');
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? 'Failed to load appointments');
        return;
      }
      setItems(data);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const startsAt = String(fd.get('startsAt'));
    const endsAt = String(fd.get('endsAt'));
    const res = await fetch('/api/proxy/crm/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        channel: String(fd.get('channel') || 'phone'),
        notes: String(fd.get('notes') || '') || undefined,
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.detail ?? 'Create failed');
      return;
    }
    e.currentTarget.reset();
    load();
  }

  async function setStatus(id: string, status: string) {
    await fetch(`/api/proxy/crm/appointments/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    load();
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-3xl">Appointments</h2>
        <p className="text-mist-200 mt-2">Store visits and booked consultations.</p>
      </div>

      <form onSubmit={create} className="grid md:grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <label className="text-xs text-mist-200 space-y-1">
          <span>Starts</span>
          <input name="startsAt" type="datetime-local" required className="w-full rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        </label>
        <label className="text-xs text-mist-200 space-y-1">
          <span>Ends</span>
          <input name="endsAt" type="datetime-local" required className="w-full rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        </label>
        <input name="channel" placeholder="Channel (phone / whatsapp / walkin)" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="notes" placeholder="Notes" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button type="submit" className="md:col-span-2 rounded-xl bg-brass-500 text-ink-950 font-semibold py-2.5">
          Book appointment
        </button>
      </form>

      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
      {pending && items.length === 0 ? <p className="text-mist-200">Loading…</p> : null}

      <ul className="space-y-2">
        {items.map((a) => (
          <li
            key={a.id}
            className="rounded-2xl border border-white/10 bg-ink-900/40 p-4 flex items-start justify-between gap-4"
          >
            <div>
              <p className="font-medium">
                {new Date(a.startsAt).toLocaleString('en-IN')} →{' '}
                {new Date(a.endsAt).toLocaleTimeString('en-IN')}
              </p>
              <p className="text-sm text-mist-200/80 mt-1">
                {a.customer
                  ? [a.customer.firstName, a.customer.lastName].filter(Boolean).join(' ')
                  : 'No customer'}
                {a.location ? ` · ${a.location.name}` : ''}
                {a.notes ? ` · ${a.notes}` : ''}
              </p>
            </div>
            <select
              className="rounded-lg bg-ink-950 border border-white/10 text-sm px-2 py-1.5"
              value={a.status}
              onChange={(e) => setStatus(a.id, e.target.value)}
            >
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="no_show">No show</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}
