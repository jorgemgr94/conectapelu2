import 'server-only';

import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { favoritesTable, organizationsTable, petsTable } from '@/db/schema';
import type { PaginationOptions } from '@/lib/types';
import { getSession, requireActor } from '../access';
import { paginate } from '../paginate';
import { isPublic } from './public-pets';

/** What a person may know about a pet they saved. `unavailable` never says why. */
export type FavoriteStatus = 'available' | 'in_process' | 'adopted' | 'unavailable';

export async function countFavorites(): Promise<number> {
  const actor = await requireActor();
  return db.$count(favoritesTable, eq(favoritesTable.userId, actor.id));
}

function selectSavedPets() {
  return db
    .select({
      id: petsTable.id,
      name: petsTable.name,
      breed: petsTable.breed,
      birthDate: petsTable.birthDate,
      image: petsTable.image,
      petStatus: petsTable.status,
      archivedAt: petsTable.archivedAt,
      organizationStatus: organizationsTable.status,
      isPublic: sql<boolean>`${isPublic}`,
    })
    .from(favoritesTable)
    .innerJoin(petsTable, eq(favoritesTable.petId, petsTable.id))
    .innerJoin(organizationsTable, eq(petsTable.organizationId, organizationsTable.id));
}

/** Leaves out every internal field, so a page cannot show the reason by mistake. */
function toFavorite({
  id,
  name,
  petStatus,
  archivedAt,
  organizationStatus,
  isPublic: available,
  ...details
}: Awaited<ReturnType<typeof selectSavedPets>>[number]) {
  // Archiving promises that the pet is no longer shown, and a label is no way to learn of a death.
  const withdrawn = archivedAt || organizationStatus !== 'active' || petStatus === 'deceased';
  let status: FavoriteStatus = 'unavailable';
  if (available) status = 'available';
  else if (!withdrawn && petStatus === 'reserved') status = 'in_process';
  else if (!withdrawn && petStatus === 'adopted') status = 'adopted';
  return { id, name, status, details: withdrawn ? null : details };
}

/** Every pet the person saved, also after it leaves the catalog. */
export async function listFavorites(options?: PaginationOptions) {
  const actor = await requireActor();

  return paginate(options, countFavorites, async ({ limit, offset }) => {
    const pets = await selectSavedPets()
      .where(eq(favoritesTable.userId, actor.id))
      .orderBy(desc(favoritesTable.createdAt), desc(petsTable.id))
      .limit(limit)
      .offset(offset);
    return pets.map(toFavorite);
  });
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
