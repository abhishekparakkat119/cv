'use client';

import { FormEvent, useEffect, useState, useTransition } from 'react';

type Task = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  dueAt: string | null;
  reminderAt: string | null;
  assignee: { name: string } | null;
  customer: { firstName: string | null; lastName: string | null } | null;
};

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    startTransition(async () => {
      const res = await fetch('/api/proxy/crm/tasks');
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? 'Failed to load tasks');
        return;
      }
      setTasks(data);
    });
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/proxy/crm/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: String(fd.get('title')),
        description: String(fd.get('description') || '') || undefined,
        dueAt: String(fd.get('dueAt') || '') || undefined,
        reminderAt: String(fd.get('reminderAt') || '') || undefined,
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.detail ?? 'Create failed');
      return;
    }
    e.currentTarget.reset();
    load();
  }

  async function setStatus(id: string, status: string) {
    await fetch(`/api/proxy/crm/tasks/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    load();
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-3xl">Tasks & reminders</h2>
        <p className="text-mist-200 mt-2">Follow-ups, reminders, and assignee work.</p>
      </div>

      <form onSubmit={create} className="grid md:grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-ink-900/50 p-5">
        <input name="title" required placeholder="Task title" className="md:col-span-2 rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <input name="description" placeholder="Description" className="md:col-span-2 rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        <label className="text-xs text-mist-200 space-y-1">
          <span>Due</span>
          <input name="dueAt" type="datetime-local" className="w-full rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        </label>
        <label className="text-xs text-mist-200 space-y-1">
          <span>Reminder</span>
          <input name="reminderAt" type="datetime-local" className="w-full rounded-xl bg-ink-950 border border-white/10 px-3 py-2" />
        </label>
        <button type="submit" className="md:col-span-2 rounded-xl bg-brass-500 text-ink-950 font-semibold py-2.5">
          Add task
        </button>
      </form>

      {error ? <p className="text-red-300 text-sm">{error}</p> : null}
      {pending && tasks.length === 0 ? <p className="text-mist-200">Loading…</p> : null}

      <ul className="space-y-2">
        {tasks.map((task) => (
          <li
            key={task.id}
            className="rounded-2xl border border-white/10 bg-ink-900/40 p-4 flex items-start justify-between gap-4"
          >
            <div>
              <p className="font-medium">{task.title}</p>
              <p className="text-sm text-mist-200/80 mt-1">
                {task.customer
                  ? [task.customer.firstName, task.customer.lastName].filter(Boolean).join(' ')
                  : 'No customer'}
                {task.dueAt
                  ? ` · due ${new Date(task.dueAt).toLocaleString('en-IN')}`
                  : ''}
                {task.assignee ? ` · ${task.assignee.name}` : ''}
              </p>
            </div>
            <select
              className="rounded-lg bg-ink-950 border border-white/10 text-sm px-2 py-1.5"
              value={task.status}
              onChange={(e) => setStatus(task.id, e.target.value)}
            >
              <option value="open">Open</option>
              <option value="done">Done</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}
