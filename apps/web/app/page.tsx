import { redirect } from 'next/navigation';
import { getSessionTokens } from '@/lib/session';

export default async function HomePage() {
  const { accessToken } = await getSessionTokens();
  redirect(accessToken ? '/dashboard' : '/login');
}
