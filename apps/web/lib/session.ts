import { cookies } from 'next/headers';

export const ACCESS_COOKIE = 'pos_access';
export const REFRESH_COOKIE = 'pos_refresh';
export const TENANT_COOKIE = 'pos_tenant';

export async function getSessionTokens() {
  const jar = await cookies();
  return {
    accessToken: jar.get(ACCESS_COOKIE)?.value,
    refreshToken: jar.get(REFRESH_COOKIE)?.value,
    tenantId: jar.get(TENANT_COOKIE)?.value,
  };
}
