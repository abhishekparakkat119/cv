import { apiFetch } from '@/lib/api';
import { getSessionTokens } from '@/lib/session';

export default async function DashboardPage() {
  const { accessToken, tenantId } = await getSessionTokens();
  const me = await apiFetch<{
    name: string;
    memberships: Array<{ role: string; tenant: { name: string; verticalProfile: string } }>;
  }>('/me', { accessToken });

  const locations = tenantId
    ? await apiFetch<Array<{ id: string; code: string; name: string; type: string }>>(
        '/locations',
        { accessToken, tenantId },
      ).catch(() => [])
    : [];

  const roles = me.memberships
    .filter((m) => !tenantId || m.tenant.name)
    .map((m) => m.role);

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl text-mist-50">Executive shell</h2>
        <p className="text-mist-200 mt-2 max-w-2xl">
          Phase 1 delivers identity, multi-tenancy, RBAC, MFA, and audit. Revenue KPIs and
          module dashboards arrive in later phases.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: 'Your access', value: [...new Set(roles)].join(', ') || '—' },
          { label: 'Locations', value: String(locations.length) },
          { label: 'Platform phase', value: '1 / 14' },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-white/10 bg-ink-900/50 p-5"
          >
            <p className="text-xs uppercase tracking-[0.18em] text-brass-400">{card.label}</p>
            <p className="mt-3 text-xl text-mist-50 font-medium">{card.value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-white/10 bg-ink-900/40 p-6">
        <h3 className="font-display text-xl text-brass-300 mb-4">Locations</h3>
        {locations.length === 0 ? (
          <p className="text-mist-200/80 text-sm">No locations loaded for this tenant.</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {locations.map((loc) => (
              <li key={loc.id} className="py-3 flex items-center justify-between text-sm">
                <span className="text-mist-50 font-medium">
                  {loc.name}{' '}
                  <span className="text-mist-200/60 font-normal">({loc.code})</span>
                </span>
                <span className="text-mist-200/70 capitalize">{loc.type}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
