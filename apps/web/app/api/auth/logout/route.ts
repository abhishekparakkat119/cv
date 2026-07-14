import { NextResponse } from 'next/server';
import { ACCESS_COOKIE, REFRESH_COOKIE, TENANT_COOKIE } from '@/lib/session';
import { cookies } from 'next/headers';
import { API_URL } from '@/lib/api';

export async function POST() {
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    await fetch(`${API_URL}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => undefined);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ACCESS_COOKIE);
  res.cookies.delete(REFRESH_COOKIE);
  res.cookies.delete(TENANT_COOKIE);
  return res;
}
