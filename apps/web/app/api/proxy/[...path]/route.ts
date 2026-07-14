import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { API_URL } from '@/lib/api';
import { ACCESS_COOKIE, TENANT_COOKIE } from '@/lib/session';

type Params = { params: Promise<{ path: string[] }> };

async function proxy(req: NextRequest, { params }: Params) {
  const { path } = await params;
  const jar = await cookies();
  const accessToken = jar.get(ACCESS_COOKIE)?.value;
  const tenantId = jar.get(TENANT_COOKIE)?.value;
  if (!accessToken) {
    return NextResponse.json({ detail: 'Unauthorized' }, { status: 401 });
  }

  const target = `${API_URL}/api/v1/${path.join('/')}${req.nextUrl.search}`;
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const upstream = await fetch(target, {
    method: req.method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(tenantId ? { 'X-Tenant-Id': tenantId } : {}),
    },
    body: hasBody ? await req.text() : undefined,
  });

  const text = await upstream.text();
  return new NextResponse(text, {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json' },
  });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
