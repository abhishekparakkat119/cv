'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Template = {
  id: string;
  channel: string;
  code: string;
  subject: string | null;
  body: string;
};

type Dispatch = {
  id: string;
  channel: string;
  toAddress: string;
  status: string;
  provider: string | null;
  createdAt: string;
  subject: string | null;
};

export default function NotificationsPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const [t, d] = await Promise.all([
        fetch('/api/proxy/notifications/templates').then((r) => r.json()),
        fetch('/api/proxy/notifications/dispatches').then((r) => r.json()),
      ]);
      if (Array.isArray(t)) setTemplates(t);
      else setError(t.detail ?? 'Failed to load templates');
      if (Array.isArray(d)) setDispatches(d);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function createTemplate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/notifications/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: String(fd.get('channel')),
        code: String(fd.get('code')),
        subject: String(fd.get('subject') || '') || undefined,
        body: String(fd.get('body')),
      }),
    });
    if (!res.ok) {
      setError((await res.json()).detail ?? 'Create failed');
      return;
    }
    e.currentTarget.reset();
    load();
  }

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/notifications/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: String(fd.get('channel')),
        to: String(fd.get('to')),
        templateCode: String(fd.get('templateCode') || '') || undefined,
        body: String(fd.get('body') || '') || undefined,
        vars: { customerName: 'Ananya' },
      }),
    });
    if (!res.ok) {
      setError((await res.json()).detail ?? 'Send failed');
      return;
    }
    e.currentTarget.reset();
    load();
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Notifications</h2>
        <p className="text-mist-200 mt-2">
          Templates and dispatches across email, WhatsApp, SMS, push, and Slack adapters.
        </p>
      </div>
      {error && <p className="text-rose-300 text-sm">{error}</p>}

      <form onSubmit={createTemplate} className="grid md:grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <select name="channel" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="whatsapp">whatsapp</option>
          <option value="email">email</option>
          <option value="sms">sms</option>
          <option value="push">push</option>
          <option value="slack">slack</option>
        </select>
        <input name="code" required placeholder="template_code" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="subject" placeholder="Subject" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2 md:col-span-2" />
        <textarea name="body" required placeholder="Body with {{customerName}}" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2 md:col-span-2 min-h-24" />
        <button disabled={pending} className="md:col-span-2 rounded-xl bg-brass-500/90 text-ink-950 font-medium px-4 py-2">
          Save template
        </button>
      </form>

      <form onSubmit={send} className="grid md:grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <select name="channel" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2">
          <option value="whatsapp">whatsapp</option>
          <option value="email">email</option>
          <option value="sms">sms</option>
          <option value="slack">slack</option>
        </select>
        <input name="to" required placeholder="to address / mobile / #channel" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="templateCode" placeholder="template code" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="body" placeholder="or raw body" className="rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <button disabled={pending} className="md:col-span-2 rounded-xl border border-brass-400/40 text-brass-200 px-4 py-2">
          Send now
        </button>
      </form>

      <div className="space-y-2">
        <h3 className="font-medium">Templates</h3>
        {templates.map((t) => (
          <div key={t.id} className="rounded-xl border border-white/10 px-4 py-2 text-sm">
            <span className="text-brass-300">{t.channel}</span> · {t.code}
            <p className="text-xs text-mist-200 mt-1 truncate">{t.subject ?? t.body}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-medium">Dispatches</h3>
        {dispatches.map((d) => (
          <div key={d.id} className="rounded-xl border border-white/10 px-4 py-2 text-sm flex justify-between gap-3">
            <span>
              {d.channel} → {d.toAddress} · {d.status}
            </span>
            <span className="text-mist-200 text-xs">{d.provider}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
