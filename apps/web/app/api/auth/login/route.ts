import { NextRequest, NextResponse } from 'next/server';
import { API_URL } from '@/lib/api';
import { ACCESS_COOKIE, REFRESH_COOKIE, TENANT_COOKIE } from '@/lib/session';

function setAuthCookies(
  res: NextResponse,
  tokens: { accessToken: string; refreshToken: string; activeTenantId?: string | null },
) {
  const secure = process.env.NODE_ENV === 'production';
  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 60 * 15,
  });
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  if (tokens.activeTenantId) {
    res.cookies.set(TENANT_COOKIE, tokens.activeTenantId, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const upstream = await fetch(`${API_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await upstream.json();
  if (!upstream.ok) {
    return NextResponse.json(data, { status: upstream.status });
  }
  if (data.status === 'mfa_required') {
    return NextResponse.json(data);
  }
  const res = NextResponse.json({ status: 'ok', user: data.user });
  setAuthCookies(res, {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    activeTenantId: data.user?.activeTenantId,
  });
  return res;
}
