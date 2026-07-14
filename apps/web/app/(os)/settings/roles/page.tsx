import { apiFetch } from '@/lib/api';
import { getSessionTokens } from '@/lib/session';

export default async function RolesSettingsPage() {
  const { accessToken } = await getSessionTokens();
  const roles = await apiFetch<
    Array<{ code: string; name: string; permissions: string[] }>
  >('/roles', { accessToken }).catch(() => []);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-3xl">Roles & permissions</h2>
        <p className="text-mist-200 mt-2">RBAC catalog seeded for Parakkat OS.</p>
      </div>
      <div className="space-y-3">
        {roles.map((role) => (
          <article
            key={role.code}
            className="rounded-2xl border border-white/10 bg-ink-900/40 p-5"
          >
            <h3 className="text-lg text-brass-300 font-medium">
              {role.name}{' '}
              <span className="text-mist-200/60 text-sm font-normal">({role.code})</span>
            </h3>
            <p className="mt-2 text-xs text-mist-200/80 leading-relaxed">
              {role.permissions.join(' · ')}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
