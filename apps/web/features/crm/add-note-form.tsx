'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

export function AddNoteForm({ customerId }: { customerId: string }) {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch(`/api/proxy/crm/customers/${customerId}/communications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'note',
        direction: 'internal',
        body,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail ?? 'Failed to save');
      return;
    }
    setBody('');
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <textarea
        className="w-full rounded-xl bg-ink-950 border border-white/10 px-3 py-2 min-h-24"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Internal note, call summary, WhatsApp follow-up…"
        required
      />
      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
      <button type="submit" className="rounded-xl bg-brass-500 text-ink-950 font-semibold px-4 py-2">
        Save note
      </button>
    </form>
  );
}
