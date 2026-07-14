import { apiFetch } from '@/lib/api';
import { getSessionTokens } from '@/lib/session';

export default async function AuditSettingsPage() {
  const { accessToken, tenantId } = await getSessionTokens();
  if (!tenantId || !accessToken) {
    return <p className="text-mist-200">Select a tenant to view audit logs.</p>;
  }

  const logs = await apiFetch<
    Array<{
      id: string;
      action: string;
      entityType: string;
      entityId: string | null;
      createdAt: string;
      actor: { name: string; email: string } | null;
    }>
  >('/audit/logs?limit=50', { accessToken, tenantId }).catch(() => []);

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-3xl">Audit log</h2>
        <p className="text-mist-200 mt-2">Security-relevant mutations for this tenant.</p>
      </div>
      <div className="rounded-2xl border border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-ink-900/80 text-left text-mist-200/70">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-t border-white/5">
                <td className="px-4 py-3 whitespace-nowrap text-mist-200">
                  {new Date(log.createdAt).toLocaleString('en-IN')}
                </td>
                <td className="px-4 py-3">{log.actor?.email ?? '—'}</td>
                <td className="px-4 py-3">{log.action}</td>
                <td className="px-4 py-3 text-mist-200">
                  {log.entityType}
                  {log.entityId ? ` · ${log.entityId.slice(0, 8)}` : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
