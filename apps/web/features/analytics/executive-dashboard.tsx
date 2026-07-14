'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { RankingBarChart, RevenueChart } from '@/components/charts/executive-charts';

type Summary = {
  range: { from: string; to: string };
  locationId: string | null;
  locations: Array<{ id: string; code: string; name: string }>;
  revenue: { total: number; offline: number; online: number };
  profit: { value: number };
  marketing: { roas: number; mer: number; cac: number; adSpend: number };
  customers: { ltv: number; retentionRate: number; repeatPurchaseRate: number };
  retail: { footfall: number; conversionRate: number; avgBilling: number };
  inventory: { skuInStock: number; stockoutRisk: number };
  rankings: {
    stores: Array<{ rank: number; name: string; code: string; revenue: number }>;
    salespeople: Array<{ rank: number; name: string; revenue: number }>;
  };
  series: Record<string, Array<{ date: string; value: number }>>;
  aiRecommendations: Array<{
    id: string;
    title: string;
    rationale: string | null;
    impact: string;
    category: string | null;
  }>;
};

function inrFromPaise(paise: number) {
  return (paise / 100).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });
}

function defaultRange() {
  const to = new Date();
  const from = new Date(to.getTime() - 13 * 24 * 60 * 60 * 1000);
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

export function ExecutiveDashboard() {
  const initial = useMemo(() => defaultRange(), []);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [locationId, setLocationId] = useState('');
  const [compareDim, setCompareDim] = useState<'store' | 'product' | 'campaign'>('store');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [compareItems, setCompareItems] = useState<Array<{ name: string; revenue: number }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load(nextFrom = from, nextTo = to, nextLocation = locationId) {
    startTransition(async () => {
      setError(null);
      const qs = new URLSearchParams({ from: nextFrom, to: nextTo });
      if (nextLocation) qs.set('locationId', nextLocation);
      const res = await fetch(`/api/proxy/analytics/executive-summary?${qs}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? 'Failed to load dashboard');
        return;
      }
      setSummary(data);

      const cmp = await fetch(
        `/api/proxy/analytics/compare?dimension=${compareDim}&from=${nextFrom}&to=${nextTo}`,
      );
      const cmpData = await cmp.json();
      if (cmp.ok) {
        setCompareItems(
          (cmpData.items ?? []).map(
            (i: { name: string; revenue: number }) => ({
              name: i.name,
              revenue: i.revenue,
            }),
          ),
        );
      }
    });
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function exportReport(format: 'pdf' | 'xlsx') {
    setExportMsg(null);
    const res = await fetch('/api/proxy/analytics/exports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ format, from, to, locationId: locationId || undefined }),
    });
    const data = await res.json();
    if (!res.ok) {
      setExportMsg(data.detail ?? 'Export failed');
      return;
    }
    const blob = new Blob([data.download.body], {
      type: format === 'xlsx' ? 'text/csv' : 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = data.download.filename;
    a.click();
    URL.revokeObjectURL(url);
    setExportMsg(data.download.note ?? 'Export ready');
  }

  const cards = summary
    ? [
        { label: 'Revenue', value: inrFromPaise(summary.revenue.total) },
        { label: 'Offline', value: inrFromPaise(summary.revenue.offline) },
        { label: 'Online', value: inrFromPaise(summary.revenue.online) },
        { label: 'Profit', value: inrFromPaise(summary.profit.value) },
        { label: 'ROAS', value: summary.marketing.roas.toFixed(2) },
        { label: 'MER', value: summary.marketing.mer.toFixed(2) },
        { label: 'CAC', value: inrFromPaise(summary.marketing.cac) },
        { label: 'LTV', value: inrFromPaise(summary.customers.ltv) },
        { label: 'Footfall', value: summary.retail.footfall.toLocaleString('en-IN') },
        {
          label: 'Conversion',
          value: `${(summary.retail.conversionRate * 100).toFixed(1)}%`,
        },
        {
          label: 'Retention',
          value: `${(summary.customers.retentionRate * 100).toFixed(0)}%`,
        },
        {
          label: 'Repeat',
          value: `${(summary.customers.repeatPurchaseRate * 100).toFixed(0)}%`,
        },
        {
          label: 'Inventory SKUs',
          value: summary.inventory.skuInStock.toLocaleString('en-IN'),
        },
        { label: 'Stockout risk', value: String(summary.inventory.stockoutRisk) },
      ]
    : [];

  return (
    <div className="space-y-8 max-w-7xl">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl">Executive dashboard</h2>
          <p className="text-mist-200 mt-2 max-w-2xl">
            Revenue, marketing efficiency, retail conversion, inventory health, and AI
            recommendations — one composition for leadership.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportReport('xlsx')}
            className="rounded-xl bg-white/10 px-3 py-2 text-sm"
          >
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => exportReport('pdf')}
            className="rounded-xl bg-white/10 px-3 py-2 text-sm"
          >
            Export PDF
          </button>
        </div>
      </div>

      <form
        className="flex flex-wrap gap-3 items-end rounded-2xl border border-white/10 bg-ink-900/50 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
      >
        <label className="text-xs text-mist-200 space-y-1">
          <span>From</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="block rounded-lg bg-ink-950 border border-white/10 px-2 py-2"
          />
        </label>
        <label className="text-xs text-mist-200 space-y-1">
          <span>To</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="block rounded-lg bg-ink-950 border border-white/10 px-2 py-2"
          />
        </label>
        <label className="text-xs text-mist-200 space-y-1">
          <span>Store</span>
          <select
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            className="block rounded-lg bg-ink-950 border border-white/10 px-2 py-2 min-w-[180px]"
          >
            <option value="">All stores</option>
            {(summary?.locations ?? []).map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-mist-200 space-y-1">
          <span>Compare</span>
          <select
            value={compareDim}
            onChange={(e) =>
              setCompareDim(e.target.value as 'store' | 'product' | 'campaign')
            }
            className="block rounded-lg bg-ink-950 border border-white/10 px-2 py-2"
          >
            <option value="store">Stores</option>
            <option value="product">Products</option>
            <option value="campaign">Campaigns</option>
          </select>
        </label>
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-brass-500 text-ink-950 font-semibold px-4 py-2"
        >
          {pending ? 'Loading…' : 'Apply'}
        </button>
      </form>

      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
      {exportMsg ? <p className="text-mist-200 text-sm">{exportMsg}</p> : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-white/10 bg-ink-900/50 p-4"
          >
            <p className="text-[11px] uppercase tracking-[0.16em] text-brass-400">
              {card.label}
            </p>
            <p className="mt-2 text-lg font-medium text-mist-50">{card.value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5">
        <h3 className="font-display text-xl text-brass-300 mb-2">Revenue trend</h3>
        {summary ? (
          <RevenueChart
            revenue={summary.series.revenue ?? []}
            offline={summary.series.revenue_offline ?? []}
            online={summary.series.revenue_online ?? []}
          />
        ) : (
          <p className="text-mist-200 text-sm py-16 text-center">Loading charts…</p>
        )}
      </section>

      <div className="grid lg:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5">
          <RankingBarChart
            title="Store ranking"
            items={(summary?.rankings.stores ?? []).map((s) => ({
              name: s.name,
              revenue: s.revenue,
            }))}
          />
        </section>
        <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5">
          <RankingBarChart
            title={
              compareDim === 'store'
                ? 'Comparison · stores'
                : compareDim === 'product'
                  ? 'Comparison · products'
                  : 'Comparison · campaigns'
            }
            items={
              compareDim === 'store'
                ? (summary?.rankings.stores ?? []).map((s) => ({
                    name: s.name,
                    revenue: s.revenue,
                  }))
                : compareItems
            }
          />
        </section>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5">
          <h3 className="font-display text-xl text-brass-300 mb-4">
            Salesperson performance
          </h3>
          <ul className="space-y-2 text-sm">
            {(summary?.rankings.salespeople ?? []).map((sp) => (
              <li
                key={sp.rank}
                className="flex items-center justify-between border-b border-white/5 pb-2"
              >
                <span>
                  #{sp.rank} {sp.name}
                </span>
                <span className="text-mist-200">{inrFromPaise(sp.revenue)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5">
          <h3 className="font-display text-xl text-brass-300 mb-4">
            AI recommendations
          </h3>
          <ul className="space-y-3">
            {(summary?.aiRecommendations ?? []).map((rec) => (
              <li key={rec.id} className="rounded-xl border border-white/10 bg-ink-950/50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-mist-50">{rec.title}</p>
                  <span className="text-[11px] uppercase tracking-wider text-brass-400">
                    {rec.impact}
                  </span>
                </div>
                <p className="text-sm text-mist-200/80 mt-1">{rec.rationale}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
