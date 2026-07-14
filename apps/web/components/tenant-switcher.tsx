'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

type Tenant = { id: string; name: string; slug: string; verticalProfile: string };

export function TenantSwitcher({
  tenants,
  activeTenantId,
}: {
  tenants: Tenant[];
  activeTenantId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className="block space-y-1.5">
      <span className="text-xs uppercase tracking-wider text-mist-200/70">Tenant</span>
      <select
        className="w-full rounded-lg bg-ink-950 border border-white/10 px-2 py-2 text-sm"
        disabled={pending || tenants.length === 0}
        value={activeTenantId ?? ''}
        onChange={(e) => {
          const tenantId = e.target.value;
          startTransition(async () => {
            await fetch('/api/auth/switch-tenant', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ tenantId }),
            });
            router.refresh();
          });
        }}
      >
        {tenants.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    </label>
  );
}
