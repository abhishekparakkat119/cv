import { apiFetch } from '@/lib/api';
import { getSessionTokens } from '@/lib/session';

export default async function UsersSettingsPage() {
  const { accessToken, tenantId } = await getSessionTokens();
  if (!tenantId || !accessToken) {
    return <p className="text-mist-200">Select a tenant to manage users.</p>;
  }

  const users = await apiFetch<
    Array<{
      user: {
        id: string;
        email: string;
        name: string;
        status: string;
        mfaEnabled: boolean;
      };
      roles: Array<{ code: string }>;
    }>
  >('/users', { accessToken, tenantId }).catch(() => []);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-3xl">Users</h2>
        <p className="text-mist-200 mt-2">Tenant members and role bindings.</p>
      </div>
      <div className="rounded-2xl border border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-ink-900/80 text-left text-mist-200/70">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Roles</th>
              <th className="px-4 py-3 font-medium">MFA</th>
            </tr>
          </thead>
          <tbody>
            {users.map((row) => (
              <tr key={row.user.id} className="border-t border-white/5">
                <td className="px-4 py-3">{row.user.name}</td>
                <td className="px-4 py-3 text-mist-200">{row.user.email}</td>
                <td className="px-4 py-3">{row.roles.map((r) => r.code).join(', ')}</td>
                <td className="px-4 py-3">{row.user.mfaEnabled ? 'On' : 'Off'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
