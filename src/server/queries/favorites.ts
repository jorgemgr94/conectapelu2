import 'server-only';

import { and, count, desc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { favoritesTable, organizationsTable, petsTable } from '@/db/schema';
import type { PaginationOptions } from '@/lib/types';
import { getSession, requireActor } from '../access';
import { paginate } from '../paginate';
import { isPublic, selectPublicPets } from './public-pets';

export async function countFavorites(): Promise<number> {
  const actor = await requireActor();
  const [row] = await db
    .select({ count: count() })
    .from(favoritesTable)
    .innerJoin(petsTable, eq(favoritesTable.petId, petsTable.id))
    .innerJoin(organizationsTable, eq(petsTable.organizationId, organizationsTable.id))
    .where(and(eq(favoritesTable.userId, actor.id), isPublic));
  return row.count;
}

/** The person's saved pets that can still be adopted. A pet that comes back appears again. */
export async function listFavorites(options?: PaginationOptions) {
  const actor = await requireActor();
  const where = and(eq(favoritesTable.userId, actor.id), isPublic);

  return paginate(options, countFavorites, ({ limit, offset }) =>
    selectPublicPets()
      .innerJoin(favoritesTable, eq(favoritesTable.petId, petsTable.id))
      .where(where)
      .orderBy(desc(favoritesTable.createdAt), desc(petsTable.id))
      .limit(limit)
      .offset(offset),
  );
}

/** Also counts pets the public cannot see now. Says nothing about which ones or why. */
export async function hasFavorites(): Promise<boolean> {
  const actor = await requireActor();
  return (await db.$count(favoritesTable, eq(favoritesTable.userId, actor.id))) > 0;
}

/** False for visitors, so public pages can call it. */
export async function isFavorite(petId: string): Promise<boolean> {
  const session = await getSession();
  if (session.state !== 'active') return false;
  const found = await db.$count(
    favoritesTable,
    and(eq(favoritesTable.userId, session.actor.id), eq(favoritesTable.petId, petId)),
  );
  return found > 0;
}
