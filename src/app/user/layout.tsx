import { UserShell } from '@/components/user';
import { getSession } from '@/server/access';

export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  // Each page redirects visitors itself, because only the page knows the address to return to.
  if (session.state !== 'active') return children;
  return <UserShell user={session.actor}>{children}</UserShell>;
}
