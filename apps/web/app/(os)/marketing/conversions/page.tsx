'use client';

import { useEffect, useState, useTransition } from 'react';

type Conversion = {
  id: string;
  eventName: string;
  platform: string | null;
  status: string;
  value: string | null;
  invoiceId: string | null;
  providerMessageId: string | null;
  occurredAt: string;
};

export default function MarketingConversionsPage() {
  const [rows, setRows] = useState<Conversion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const res = await fetch('/api/proxy/marketing/conversions').then((r) => r.json());
      if (Array.isArray(res)) setRows(res);
      else setError(res.detail ?? 'Failed to load conversions');
    });
  }, []);

  const inr = (paise: string | null) => {
    if (!paise) return '—';
    return (Number(paise) / 100).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Offline conversions</h2>
        <p className="text-mist-200 mt-2">
          Meta CAPI and Google OCI Purchase events emitted from retail invoices.
        </p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}
      <div className="space-y-2">
        {rows.map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap justify-between gap-3 rounded-xl border border-white/10 px-4 py-3"
          >
            <div>
              <p className="font-medium">
                {r.eventName} · {r.platform ?? '—'}
              </p>
              <p className="text-sm text-mist-200">
                {r.status}
                {r.invoiceId ? ` · invoice ${r.invoiceId.slice(0, 8)}…` : ''}
                {r.providerMessageId ? ` · ${r.providerMessageId}` : ''}
              </p>
            </div>
            <div className="text-right text-sm">
              <p className="text-brass-300">{inr(r.value)}</p>
              <p className="text-mist-200">
                {new Date(r.occurredAt).toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        ))}
        {!rows.length && !error && (
          <p className="text-sm text-mist-200">
            Create a retail invoice to emit meta_capi + google_oci events.
          </p>
        )}
      </div>
    </div>
  );
}
