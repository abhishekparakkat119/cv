'use client';

import { useEffect, useState, useTransition } from 'react';

type Lead = {
  id: string;
  title: string | null;
  stage: string;
  source: string | null;
  score: number | null;
  expectedValue: string | null;
  customer: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    mobile: string | null;
  } | null;
  owner: { name: string } | null;
};

type Pipeline = {
  stages: string[];
  columns: Record<string, Lead[]>;
  total: number;
};

const stageLabel: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  appointment: 'Appointment',
  won: 'Won',
  lost: 'Lost',
};

export default function PipelinePage() {
  const [data, setData] = useState<Pipeline | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const res = await fetch('/api/proxy/crm/leads/pipeline');
      const json = await res.json();
      if (!res.ok) {
        setError(json.detail ?? 'Failed to load pipeline');
        return;
      }
      setData(json);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function move(leadId: string, stage: string) {
    const res = await fetch(`/api/proxy/crm/leads/${leadId}/stage`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage }),
    });
    if (!res.ok) {
      const json = await res.json();
      setError(json.detail ?? 'Stage update failed');
      return;
    }
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl">Lead pipeline</h2>
        <p className="text-mist-200 mt-2">
          Drag-free board — move leads between stages. {data ? `${data.total} open leads` : null}
        </p>
      </div>

      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
      {pending && !data ? <p className="text-mist-200">Loading…</p> : null}

      <div className="flex gap-3 overflow-x-auto pb-4">
        {(data?.stages ?? []).map((stage) => (
          <div
            key={stage}
            className="min-w-[240px] w-[240px] rounded-2xl border border-white/10 bg-ink-900/40 p-3"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-brass-300">
                {stageLabel[stage] ?? stage}
              </h3>
              <span className="text-xs text-mist-200/70">
                {data?.columns[stage]?.length ?? 0}
              </span>
            </div>
            <div className="space-y-2">
              {(data?.columns[stage] ?? []).map((lead) => (
                <article
                  key={lead.id}
                  className="rounded-xl border border-white/10 bg-ink-950/70 p-3 space-y-2"
                >
                  <p className="text-sm font-medium text-mist-50">
                    {lead.title ?? 'Untitled'}
                  </p>
                  <p className="text-xs text-mist-200/80">
                    {lead.customer
                      ? [lead.customer.firstName, lead.customer.lastName]
                          .filter(Boolean)
                          .join(' ')
                      : 'No customer'}
                    {lead.customer?.mobile ? ` · ${lead.customer.mobile}` : ''}
                  </p>
                  {lead.expectedValue ? (
                    <p className="text-xs text-brass-400">
                      ₹{(Number(lead.expectedValue) / 100).toLocaleString('en-IN')}
                    </p>
                  ) : null}
                  <select
                    className="w-full rounded-lg bg-ink-900 border border-white/10 text-xs px-2 py-1.5"
                    value={lead.stage}
                    onChange={(e) => move(lead.id, e.target.value)}
                  >
                    {(data?.stages ?? []).map((s) => (
                      <option key={s} value={s}>
                        {stageLabel[s] ?? s}
                      </option>
                    ))}
                  </select>
                </article>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
