import Link from 'next/link';
import { redirect } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { getSessionTokens } from '@/lib/session';
import { TenantSwitcher } from '@/components/tenant-switcher';
import { LogoutButton } from '@/components/logout-button';

type MeResponse = {
  id: string;
  email: string;
  name: string;
  mfaEnabled: boolean;
  memberships: Array<{
    tenant: { id: string; name: string; slug: string; verticalProfile: string };
    role: string;
  }>;
};

const nav = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/crm/customers', label: 'Customers' },
  { href: '/crm/pipeline', label: 'Pipeline' },
  { href: '/crm/tasks', label: 'Tasks' },
  { href: '/crm/appointments', label: 'Appointments' },
  { href: '/retail/walk-ins', label: 'Walk-ins' },
  { href: '/retail/invoices', label: 'Invoices' },
  { href: '/retail/footfall', label: 'Footfall' },
  { href: '/retail/targets', label: 'Targets' },
  { href: '/retail/performance', label: 'Retail perf.' },
  { href: '/ecommerce/connect', label: 'Shopify' },
  { href: '/ecommerce/products', label: 'Products' },
  { href: '/ecommerce/orders', label: 'Orders' },
  { href: '/ecommerce/abandoned-carts', label: 'Carts' },
  { href: '/ecommerce/coupons', label: 'Coupons' },
  { href: '/ecommerce/analytics', label: 'Ecom analytics' },
  { href: '/inventory/stock', label: 'Stock' },
  { href: '/inventory/purchase-orders', label: 'POs' },
  { href: '/inventory/insights', label: 'Ageing' },
  { href: '/finance', label: 'Finance' },
  { href: '/automation/workflows', label: 'Automation' },
  { href: '/notifications', label: 'Notifications' },
  { href: '/marketing/connect', label: 'Ad connect' },
  { href: '/marketing/campaigns', label: 'Campaigns' },
  { href: '/marketing/dashboard', label: 'ROAS' },
  { href: '/marketing/conversions', label: 'CAPI / OCI' },
  { href: '/settings/users', label: 'Users' },
  { href: '/settings/roles', label: 'Roles' },
  { href: '/settings/audit', label: 'Audit' },
  { href: '/settings/security', label: 'Security' },
];

export default async function OsLayout({ children }: { children: React.ReactNode }) {
  const { accessToken, tenantId } = await getSessionTokens();
  if (!accessToken) redirect('/login');

  let me: MeResponse;
  try {
    me = await apiFetch<MeResponse>('/me', { accessToken });
  } catch {
    redirect('/login');
  }

  const tenants = me.memberships.map((m) => m.tenant);
  const uniqueTenants = [...new Map(tenants.map((t) => [t.id, t])).values()];
  const active =
    uniqueTenants.find((t) => t.id === tenantId) ?? uniqueTenants[0] ?? null;

  return (
    <div className="min-h-screen bg-os-glow flex">
      <aside className="w-64 border-r border-white/10 bg-ink-900/60 backdrop-blur-md p-5 flex flex-col gap-8">
        <div>
          <p className="font-display text-2xl text-brass-300">Parakkat OS</p>
          <p className="text-xs text-mist-200/70 mt-1">Phase 8 · Marketing</p>
        </div>
        <TenantSwitcher tenants={uniqueTenants} activeTenantId={active?.id ?? null} />
        <nav className="flex flex-col gap-1">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-sm text-mist-100 hover:bg-white/5 transition"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-2 text-sm text-mist-200/80">
          <p className="font-medium text-mist-50">{me.name}</p>
          <p className="truncate">{me.email}</p>
          <LogoutButton />
        </div>
      </aside>
      <div className="flex-1 min-w-0">
        <header className="border-b border-white/10 px-8 py-4 flex items-center justify-between bg-ink-950/30 backdrop-blur">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-brass-400">Active tenant</p>
            <h1 className="font-display text-xl text-mist-50">
              {active?.name ?? 'No tenant'}
            </h1>
          </div>
          <p className="text-sm text-mist-200/70">
            MFA {me.mfaEnabled ? 'enabled' : 'not enabled'}
          </p>
        </header>
        <main className="p-8 animate-rise">{children}</main>
      </div>
    </div>
  );
}
