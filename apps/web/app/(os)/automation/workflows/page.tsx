'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Recipe = {
  code: string;
  name: string;
  description: string;
  triggerType: string;
  nodeCount: number;
};

type Workflow = {
  id: string;
  name: string;
  status: string;
  triggerType: string;
  recipeCode: string | null;
  version: number;
};

type Run = {
  id: string;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  definition: { name: string; triggerType: string };
};

export default function WorkflowsPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const [r, w, runsRes] = await Promise.all([
        fetch('/api/proxy/automation/templates').then((x) => x.json()),
        fetch('/api/proxy/automation/workflows').then((x) => x.json()),
        fetch('/api/proxy/automation/runs').then((x) => x.json()),
      ]);
      if (Array.isArray(r)) setRecipes(r);
      else setError(r.detail ?? 'Failed to load recipes');
      if (Array.isArray(w)) setWorkflows(w);
      if (Array.isArray(runsRes)) setRuns(runsRes);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function install(code: string) {
    const res = await fetch('/api/proxy/automation/workflows/install-recipe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipeCode: code }),
    });
    if (!res.ok) {
      setError((await res.json()).detail ?? 'Install failed');
      return;
    }
    load();
  }

  async function publish(id: string) {
    const res = await fetch(`/api/proxy/automation/workflows/${id}/publish`, {
      method: 'POST',
    });
    if (!res.ok) {
      setError((await res.json()).detail ?? 'Publish failed');
      return;
    }
    load();
  }

  async function test(id: string) {
    const res = await fetch(`/api/proxy/automation/workflows/${id}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payload: {
          customerName: 'Ananya Nair',
          customerMobile: '+919876543210',
          customerEmail: 'ananya.nair@example.com',
          amount: '18500000',
        },
      }),
    });
    if (!res.ok) {
      setError((await res.json()).detail ?? 'Test failed');
      return;
    }
    load();
  }

  async function createCustom(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/automation/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: String(fd.get('name')),
        triggerType: String(fd.get('triggerType')),
        description: String(fd.get('description') || '') || undefined,
        graph: {
          nodes: [
            { id: 't', type: 'trigger', config: { event: String(fd.get('triggerType')) } },
            {
              id: 'n1',
              type: 'send_notification',
              config: {
                channel: String(fd.get('channel')),
                templateCode: String(fd.get('templateCode')),
              },
            },
          ],
          edges: [{ from: 't', to: 'n1' }],
        },
      }),
    });
    if (!res.ok) {
      setError((await res.json()).detail ?? 'Create failed');
      return;
    }
    e.currentTarget.reset();
    load();
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Automation</h2>
        <p className="text-mist-200 mt-2">
          Install recipes, publish workflows, and run purchase journeys (inline saga engine).
        </p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}

      <div className="space-y-2">
        <h3 className="font-medium">Built-in recipes ({recipes.length})</h3>
        <div className="grid md:grid-cols-2 gap-2">
          {recipes.map((r) => (
            <div key={r.code} className="rounded-xl border border-white/10 p-3 flex justify-between gap-3">
              <div>
                <p className="font-medium text-sm">{r.name}</p>
                <p className="text-xs text-mist-200 mt-1">
                  {r.triggerType} · {r.nodeCount} nodes
                </p>
              </div>
              <button
                disabled={pending}
                onClick={() => install(r.code)}
                className="text-xs rounded-lg border border-brass-400/40 px-2 py-1 text-brass-200 h-fit"
              >
                Install
              </button>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={createCustom} className="grid md:grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <input name="name" required placeholder="Workflow name" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="triggerType" required defaultValue="CustomerPurchased" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <select name="channel" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="whatsapp">whatsapp</option>
          <option value="email">email</option>
          <option value="sms">sms</option>
          <option value="slack">slack</option>
          <option value="push">push</option>
        </select>
        <input name="templateCode" required defaultValue="post_purchase_thanks" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="description" placeholder="Description" className="md:col-span-2 rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button className="md:col-span-2 rounded-xl bg-brass-500/90 text-ink-950 font-medium px-4 py-2">
          Create simple workflow
        </button>
      </form>

      <div className="space-y-2">
        <h3 className="font-medium">Workflows</h3>
        {workflows.map((w) => (
          <div key={w.id} className="rounded-xl border border-white/10 px-4 py-3 flex justify-between gap-3 items-center">
            <div>
              <p className="font-medium">
                {w.name} · <span className="text-mist-200 text-sm">{w.status}</span>
              </p>
              <p className="text-xs text-mist-200">
                {w.triggerType} · v{w.version} {w.recipeCode ? `· ${w.recipeCode}` : ''}
              </p>
            </div>
            <div className="flex gap-2">
              {w.status !== 'published' && (
                <button onClick={() => publish(w.id)} className="text-xs rounded-lg border border-brass-400/40 px-2 py-1 text-brass-200">
                  Publish
                </button>
              )}
              <button onClick={() => test(w.id)} className="text-xs rounded-lg border border-white/20 px-2 py-1">
                Test
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-medium">Recent runs</h3>
        {runs.map((r) => (
          <div key={r.id} className="rounded-xl border border-white/10 px-4 py-2 text-sm flex justify-between">
            <span>
              {r.definition.name} · {r.status}
            </span>
            <span className="text-mist-200">{new Date(r.startedAt).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
