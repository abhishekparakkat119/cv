const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export type ApiError = {
  title?: string;
  detail?: string;
  status?: number;
};

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { accessToken?: string; tenantId?: string } = {},
): Promise<T> {
  const { accessToken, tenantId, headers, ...rest } = options;
  const res = await fetch(`${API_URL}/api/v1${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(tenantId ? { 'X-Tenant-Id': tenantId } : {}),
      ...(headers ?? {}),
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    let body: ApiError = {};
    try {
      body = (await res.json()) as ApiError;
    } catch {
      body = { detail: res.statusText, status: res.status };
    }
    throw Object.assign(new Error(body.detail ?? body.title ?? 'Request failed'), {
      status: res.status,
      body,
    });
  }

  return (await res.json()) as T;
}

export { API_URL };
