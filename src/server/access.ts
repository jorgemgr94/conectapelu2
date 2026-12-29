import 'server-only';

import { eq } from 'drizzle-orm';
import { cache } from 'react';
import { db } from '@/db';
import { usersTable } from '@/db/schema';
import { createClient } from '@/lib/supabase/server';
import { ActionError } from './action';

export type Actor = typeof usersTable.$inferSelect;

type Session =
  | { state: 'anonymous' }
  | { state: 'missing_profile' }
  | { state: 'inactive' }
  | { state: 'active'; actor: Actor };

/** Identifies the person behind the request. Reads the role from the database, never the token. */
export const getSession = cache(async (): Promise<Session> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { state: 'anonymous' };

  const actor = await db.query.usersTable.findFirst({ where: eq(usersTable.id, data.user.id) });
  if (!actor) return { state: 'missing_profile' };
  if (actor.status !== 'active') return { state: 'inactive' };
  return { state: 'active', actor };
});

export async function requireActor(): Promise<Actor> {
  const session = await getSession();
  if (session.state === 'anonymous') throw new ActionError('unauthenticated');
  if (session.state !== 'active') throw new ActionError('forbidden');
  return session.actor;
}

export async function requireAppAdmin(): Promise<Actor> {
  const actor = await requireActor();
  if (actor.role !== 'app_admin') throw new ActionError('forbidden');
  return actor;
}
