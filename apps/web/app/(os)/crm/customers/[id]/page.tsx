import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { getSessionTokens } from '@/lib/session';
import { AddNoteForm } from '@/features/crm/add-note-form';

type Params = { params: Promise<{ id: string }> };

export default async function CustomerDetailPage({ params }: Params) {
  const { id } = await params;
  const { accessToken, tenantId } = await getSessionTokens();
  if (!accessToken || !tenantId) notFound();

  let customer: Awaited<ReturnType<typeof loadCustomer>>;
  try {
    customer = await loadCustomer(accessToken, tenantId, id);
  } catch {
    notFound();
  }

  const name =
    [customer.firstName, customer.lastName].filter(Boolean).join(' ') || 'Customer';

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <Link href="/crm/customers" className="text-sm text-brass-400 hover:text-brass-300">
          ← Customers
        </Link>
        <h2 className="font-display text-3xl mt-2">{name}</h2>
        <p className="text-mist-200 mt-1">
          {customer.mobile ?? 'No mobile'} · {customer.email ?? 'No email'}
        </p>
      </div>

      <div className="grid md:grid-cols-4 gap-3">
        {[
          { label: 'LTV', value: `₹${(Number(customer.lifetimeValue) / 100).toLocaleString('en-IN')}` },
          { label: 'Loyalty', value: String(customer.loyaltyPoints) },
          { label: 'Salesperson', value: customer.salesperson?.name ?? '—' },
          { label: 'Store', value: customer.location?.name ?? '—' },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-white/10 bg-ink-900/50 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-brass-400">{card.label}</p>
            <p className="mt-2 text-lg">{card.value}</p>
          </div>
        ))}
      </div>

      {customer.notes ? (
        <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5">
          <h3 className="font-display text-xl text-brass-300 mb-2">Notes</h3>
          <p className="text-mist-100 whitespace-pre-wrap">{customer.notes}</p>
        </section>
      ) : null}

      <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5 space-y-4">
        <h3 className="font-display text-xl text-brass-300">Add note / communication</h3>
        <AddNoteForm customerId={customer.id} />
      </section>

      <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5">
        <h3 className="font-display text-xl text-brass-300 mb-4">Timeline</h3>
        <ul className="space-y-3">
          {customer.communications.map((c) => (
            <li key={c.id} className="border-b border-white/5 pb-3 text-sm">
              <p className="text-mist-200/70">
                {new Date(c.occurredAt).toLocaleString('en-IN')} · {c.channel} · {c.direction}
              </p>
              <p className="text-mist-50 mt-1">{c.subject ?? c.body}</p>
            </li>
          ))}
          {customer.storeVisits.map((v) => (
            <li key={v.id} className="border-b border-white/5 pb-3 text-sm">
              <p className="text-mist-200/70">
                {new Date(v.visitedAt).toLocaleString('en-IN')} · store visit ·{' '}
                {v.location.name}
              </p>
              <p className="text-mist-50 mt-1">{v.purpose ?? v.notes ?? 'Visit logged'}</p>
            </li>
          ))}
          {customer.leads.map((l) => (
            <li key={l.id} className="border-b border-white/5 pb-3 text-sm">
              <p className="text-mist-200/70">Lead · {l.stage}</p>
              <p className="text-mist-50 mt-1">{l.title ?? 'Untitled lead'}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-5">
        <h3 className="font-display text-xl text-brass-300 mb-4">Wishlist</h3>
        <ul className="space-y-2 text-sm">
          {customer.wishlistItems.map((w) => (
            <li key={w.id} className="text-mist-100">
              {w.title ?? 'Item'}{' '}
              <span className="text-mist-200/70">{w.notes ? `— ${w.notes}` : ''}</span>
            </li>
          ))}
          {customer.wishlistItems.length === 0 ? (
            <li className="text-mist-200/70">No wishlist items</li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}

async function loadCustomer(accessToken: string, tenantId: string, id: string) {
  return apiFetch<{
    id: string;
    firstName: string | null;
    lastName: string | null;
    mobile: string | null;
    email: string | null;
    notes: string | null;
    loyaltyPoints: number;
    lifetimeValue: string;
    salesperson: { name: string } | null;
    location: { name: string } | null;
    communications: Array<{
      id: string;
      channel: string;
      direction: string;
      subject: string | null;
      body: string | null;
      occurredAt: string;
    }>;
    storeVisits: Array<{
      id: string;
      visitedAt: string;
      purpose: string | null;
      notes: string | null;
      location: { name: string };
    }>;
    leads: Array<{ id: string; title: string | null; stage: string }>;
    wishlistItems: Array<{ id: string; title: string | null; notes: string | null }>;
  }>(`/crm/customers/${id}`, { accessToken, tenantId });
}
