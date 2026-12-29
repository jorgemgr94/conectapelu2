import 'server-only';

import { redirect } from 'next/navigation';
import { type Actor, getSession } from './access';

/**
 * Page guards. Call one on the first line of every private page: layouts and pages render
 * independently, so a check that lives only in a layout does not protect the page's data.
 */
export async function requirePageActor(returnTo?: string): Promise<Actor> {
  const session = await getSession();
  if (session.state === 'active') return session.actor;
  if (session.state === 'inactive') redirect('/login?error=inactive');
  if (session.state === 'missing_profile') redirect('/login?error=user_not_found');
  redirect(returnTo ? `/login?redirect=${encodeURIComponent(returnTo)}` : '/login');
}

export async function requireAdminPage(): Promise<Actor> {
  const actor = await requirePageActor();
  if (actor.role !== 'app_admin') redirect('/login?error=not_authorized');
  return actor;
}
