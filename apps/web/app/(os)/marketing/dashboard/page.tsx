'use client';

import { useEffect, useState, useTransition } from 'react';

type Dashboard = {
  spend: number;
  revenue: number;
  conversions: number;
  roas: number | null;
  cac: number | null;
  budget: number;
  budgetUtilization: number | null;
  campaigns: Array<{
    campaignId: string;
    name: string;
    platform: string;
    spend: number;
    revenue: number;
    attributedRevenue: number;
    roas: number | null;
  }>;
  lookerStudio?: {
    guidance: string;
    suggestedBlends: string[];
  };
};

export default function MarketingDashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [model, setModel] = useState<'last_click' | 'linear'>('last_click');
  const [attrNote, setAttrNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const [dash, attr] = await Promise.all([
        fetch('/api/proxy/marketing/dashboard').then((r) => r.json()),
        fetch(`/api/proxy/marketing/attribution?model=${model}`).then((r) => r.json()),
      ]);
      if (dash.detail) {
        setError(dash.detail);
        return;
      }
      setData(dash);
      if (attr.model) {
        setAttrNote(
          `${attr.model}: ${attr.campaigns?.length ?? 0} campaigns · MER ${attr.summary?.mer ?? '—'}`,
        );
      }
    });
  }

  useEffect(() => {
    load();
  }, [model]);

  const inr = (paise: number) =>
    (paise / 100).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl">Budget & ROAS</h2>
          <p className="text-mist-200 mt-2">Paid media spend vs attributed revenue.</p>
        </div>
        <select
          value={model}
          onChange={(e) => setModel(e.target.value as 'last_click' | 'linear')}
          className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2 text-sm"
        >
          <option value="last_click">Last click</option>
          <option value="linear">Linear</option>
        </select>
      </div>

      {error && <p className="text-rose-300 text-sm">{error}</p>}
      {attrNote && <p className="text-sm text-mist-200">{attrNote}</p>}

      {data && (
        <>
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              ['Spend', inr(data.spend)],
              ['Revenue', inr(data.revenue)],
              ['ROAS', data.roas != null ? String(data.roas) : '—'],
              ['Conversions', String(data.conversions)],
              ['Budget', inr(data.budget)],
              [
                'Utilization',
                data.budgetUtilization != null
                  ? `${(data.budgetUtilization * 100).toFixed(1)}%`
                  : '—',
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-ink-900/40 p-4">
                <p className="text-xs uppercase tracking-wider text-mist-200/70">{label}</p>
                <p className="font-display text-2xl text-mist-50 mt-1">{value}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h3 className="font-medium">Attribution</h3>
            {data.campaigns.map((c) => (
              <div
                key={c.campaignId}
                className="flex justify-between rounded-xl border border-white/10 px-4 py-3"
              >
                <p>
                  {c.name}{' '}
                  <span className="text-mist-200 text-sm">{c.platform}</span>
                </p>
                <p className="text-brass-300">
                  {inr(c.attributedRevenue)} · ROAS {c.roas ?? '—'}
                </p>
              </div>
            ))}
          </div>

          {data.lookerStudio && (
            <div className="rounded-2xl border border-white/10 bg-ink-900/40 p-5 space-y-2">
              <h3 className="font-medium">Looker Studio</h3>
              <p className="text-sm text-mist-200">{data.lookerStudio.guidance}</p>
              <ul className="text-sm text-mist-200/80 list-disc pl-5">
                {data.lookerStudio.suggestedBlends.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
