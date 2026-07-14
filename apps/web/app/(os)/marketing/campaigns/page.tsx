'use client';

import { useEffect, useState, useTransition } from 'react';

type Campaign = {
  id: string;
  name: string;
  channel: string | null;
  status: string;
  adAccount: { platform: string; name: string | null };
  totals: { spend: number; conversions: number; revenue: number };
};

export default function MarketingCampaignsPage() {
  const [rows, setRows] = useState<Campaign[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const res = await fetch('/api/proxy/marketing/campaigns').then((r) => r.json());
      if (Array.isArray(res)) setRows(res);
      else setError(res.detail ?? 'Failed to load campaigns');
    });
  }, []);

  const inr = (paise: number) =>
    (paise / 100).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Campaigns</h2>
        <p className="text-mist-200 mt-2">7-day spend, conversions, and attributed revenue.</p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}
      <div className="space-y-2">
        {rows.map((c) => {
          const roas =
            c.totals.spend > 0
              ? (c.totals.revenue / c.totals.spend).toFixed(2)
              : '—';
          return (
            <div
              key={c.id}
              className="flex flex-wrap justify-between gap-3 rounded-xl border border-white/10 px-4 py-3"
            >
              <div>
                <p className="font-medium">{c.name}</p>
                <p className="text-sm text-mist-200">
                  {c.adAccount.platform} · {c.channel ?? '—'} · {c.status}
                </p>
              </div>
              <div className="text-right text-sm">
                <p className="text-brass-300">{inr(c.totals.spend)} spend</p>
                <p className="text-mist-200">
                  {c.totals.conversions} conv · ROAS {roas}
                </p>
              </div>
            </div>
          );
        })}
        {!rows.length && !error && (
          <p className="text-sm text-mist-200">Connect platforms and sync to load campaigns.</p>
        )}
      </div>
    </div>
  );
}
