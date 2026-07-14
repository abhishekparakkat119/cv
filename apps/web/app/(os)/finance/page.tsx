'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Summary = {
  revenue: number;
  revenueOffline: number;
  revenueOnline: number;
  expenses: number;
  profit: number;
  cashNet: number;
};

export default function FinancePage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [cashflow, setCashflow] = useState<Array<{ date: string; inflow: number; outflow: number; net: number }>>([]);
  const [ledger, setLedger] = useState<Array<{ accountCode: string; direction: string; amount: string; memo: string | null }>>([]);
  const [tax, setTax] = useState<{ estimatedOutputTax: number; taxableSupply: number; note: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const [s, c, l, t] = await Promise.all([
        fetch('/api/proxy/finance/summary').then((r) => r.json()),
        fetch('/api/proxy/finance/cashflow').then((r) => r.json()),
        fetch('/api/proxy/finance/ledger').then((r) => r.json()),
        fetch('/api/proxy/finance/tax-reports').then((r) => r.json()),
      ]);
      if (s.revenue !== undefined) setSummary(s);
      else setError(s.detail ?? 'Failed to load finance');
      if (Array.isArray(c)) setCashflow(c);
      if (Array.isArray(l)) setLedger(l.slice(0, 20));
      if (t.estimatedOutputTax !== undefined) setTax(t);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function addExpense(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/finance/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: String(fd.get('category')),
        amount: String(fd.get('amount')),
        vendorName: String(fd.get('vendorName') || '') || undefined,
        notes: String(fd.get('notes') || '') || undefined,
      }),
    });
    if (!res.ok) {
      setError((await res.json()).detail ?? 'Expense failed');
      return;
    }
    e.currentTarget.reset();
    load();
  }

  const inr = (paise: number) =>
    (paise / 100).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Finance</h2>
        <p className="text-mist-200 mt-2">Ledger posts from sales, cashflow, expenses, and tax stub.</p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}

      {summary && (
        <div className="grid sm:grid-cols-3 gap-3">
          {[
            ['Revenue', inr(summary.revenue)],
            ['Offline', inr(summary.revenueOffline)],
            ['Online', inr(summary.revenueOnline)],
            ['Expenses', inr(summary.expenses)],
            ['Profit', inr(summary.profit)],
            ['Cash net', inr(summary.cashNet)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-ink-900/40 p-4">
              <p className="text-xs uppercase tracking-wider text-mist-200/70">{label}</p>
              <p className="font-display text-2xl mt-1">{value}</p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={addExpense} className="grid md:grid-cols-4 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <input name="category" required placeholder="rent" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="amount" required placeholder="Amount paise" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="vendorName" placeholder="Vendor" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="notes" placeholder="Notes" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button disabled={pending} className="md:col-span-4 rounded-xl bg-brass-500/90 text-ink-950 font-medium px-4 py-2">
          Record expense
        </button>
      </form>

      {tax && (
        <div className="rounded-2xl border border-white/10 p-4">
          <p className="font-medium">Tax report (stub)</p>
          <p className="text-sm text-mist-200 mt-1">
            Taxable {inr(tax.taxableSupply)} · Est. output tax {inr(tax.estimatedOutputTax)}
          </p>
          <p className="text-xs text-mist-200/70 mt-1">{tax.note}</p>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-medium">Cashflow (14d)</h3>
        {cashflow.slice(-7).map((d) => (
          <div key={d.date} className="flex justify-between text-sm rounded-xl border border-white/10 px-4 py-2">
            <span>{d.date}</span>
            <span className="text-mist-200">
              in {inr(d.inflow)} / out {inr(d.outflow)}
            </span>
            <span className="text-brass-300">{inr(d.net)}</span>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-medium">Recent ledger</h3>
        {ledger.map((e, i) => (
          <div key={`${e.accountCode}-${i}`} className="flex justify-between text-sm rounded-xl border border-white/10 px-4 py-2">
            <span>
              {e.accountCode} · {e.direction} · {e.memo}
            </span>
            <span className="text-brass-300">{inr(Number(e.amount))}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
