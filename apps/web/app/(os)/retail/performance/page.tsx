'use client';

import { useEffect, useState, useTransition } from 'react';

type Performance = {
  range: { from: string; to: string };
  summary: {
    walkIns: number;
    invoices: number;
    revenue: number;
    footfall: number;
    conversionRate: number;
    avgBilling: number;
  };
  stores: Array<{
    rank: number;
    name: string;
    code: string;
    walkIns: number;
    invoices: number;
    revenue: number;
    footfall: number;
    conversionRate: number;
    avgBilling: number;
    targetAchievement: number | null;
  }>;
  salespeople: Array<{
    rank: number;
    name: string;
    invoices: number;
    revenue: number;
    avgBilling: number;
  }>;
};

function inr(paise: number) {
  return (paise / 100).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });
}

export default function PerformancePage() {
  const [data, setData] = useState<Performance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const res = await fetch('/api/proxy/retail/performance');
      const json = await res.json();
      if (!res.ok) {
        setError(json.detail ?? 'Failed to load performance');
        return;
      }
      setData(json);
    });
  }, []);

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h2 className="font-display text-3xl">Store performance</h2>
        <p className="text-mist-200 mt-2">
          Conversion, average billing, store ranking, and salesperson results
          {data ? ` · ${data.range.from} → ${data.range.to}` : ''}.
        </p>
      </div>

      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
      {pending && !data ? <p className="text-mist-200">Loading…</p> : null}

      {data ? (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { label: 'Walk-ins', value: String(data.summary.walkIns) },
              { label: 'Invoices', value: String(data.summary.invoices) },
              { label: 'Revenue', value: inr(data.summary.revenue) },
              { label: 'Footfall', value: String(data.summary.footfall) },
              {
                label: 'Conversion',
                value: `${(data.summary.conversionRate * 100).toFixed(1)}%`,
              },
              { label: 'Avg billing', value: inr(data.summary.avgBilling) },
            ].map((c) => (
              <div key={c.label} className="rounded-2xl border border-white/10 bg-ink-900/50 p-4">
                <p className="text-[11px] uppercase tracking-[0.16em] text-brass-400">{c.label}</p>
                <p className="mt-2 text-xl font-medium">{c.value}</p>
              </div>
            ))}
          </div>

          <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5">
            <h3 className="font-display text-xl text-brass-300 mb-4">Store ranking</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-mist-200/70">
                  <tr>
                    <th className="py-2">#</th>
                    <th>Store</th>
                    <th>Walk-ins</th>
                    <th>Invoices</th>
                    <th>Conv.</th>
                    <th>Avg bill</th>
                    <th>Revenue</th>
                    <th>Target</th>
                  </tr>
                </thead>
                <tbody>
                  {data.stores.map((s) => (
                    <tr key={s.code} className="border-t border-white/5">
                      <td className="py-2">{s.rank}</td>
                      <td>{s.name}</td>
                      <td>{s.walkIns}</td>
                      <td>{s.invoices}</td>
                      <td>{(s.conversionRate * 100).toFixed(1)}%</td>
                      <td>{inr(s.avgBilling)}</td>
                      <td>{inr(s.revenue)}</td>
                      <td>
                        {s.targetAchievement == null
                          ? '—'
                          : `${(s.targetAchievement * 100).toFixed(0)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5">
            <h3 className="font-display text-xl text-brass-300 mb-4">Salesperson performance</h3>
            <ul className="space-y-2 text-sm">
              {data.salespeople.map((sp) => (
                <li key={sp.rank} className="flex justify-between border-b border-white/5 pb-2">
                  <span>
                    #{sp.rank} {sp.name} · {sp.invoices} invoices
                  </span>
                  <span>
                    {inr(sp.revenue)} · avg {inr(sp.avgBilling)}
                  </span>
                </li>
              ))}
              {data.salespeople.length === 0 ? (
                <li className="text-mist-200/70">No invoice sales in range</li>
              ) : null}
            </ul>
          </section>
        </>
      ) : null}
    </div>
  );
}
