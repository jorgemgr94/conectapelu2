import 'server-only';

import { and, count, desc, eq, ilike, isNotNull, isNull, or } from 'drizzle-orm';
import { db } from '@/db';
import { citiesTable, type Pet, petsTable } from '@/db/schema';
import type { PetStatus } from '@/lib/pets';
import type { PaginatedResult, QueryOptions } from '@/lib/types';
import { requireOrganizationRole } from '../organization-access';
import { paginate } from '../paginate';
import { containsPattern } from '../search';

export interface OrganizationPetFilters {
  search?: string;
  status?: PetStatus;
  archived?: boolean;
}

export async function listOrganizationPets(
  slug: string,
  options?: QueryOptions<OrganizationPetFilters>,
): Promise<PaginatedResult<Pet>> {
  const { organization } = await requireOrganizationRole(slug, 'member');
  const { search, status, archived } = options?.filters ?? {};
  const pattern = search && containsPattern(search);
  const where = and(
    eq(petsTable.organizationId, organization.id),
    archived ? isNotNull(petsTable.archivedAt) : isNull(petsTable.archivedAt),
    status && eq(petsTable.status, status),
    pattern ? or(ilike(petsTable.name, pattern), ilike(petsTable.breed, pattern)) : undefined,
  );

  return paginate(
    options,
    () => db.$count(petsTable, where),
    ({ limit, offset }) =>
      db
        .select()
        .from(petsTable)
        .where(where)
        .orderBy(desc(petsTable.createdAt), desc(petsTable.id))
        .limit(limit)
        .offset(offset),
  );
}

/** Counts the pets in care by status. Archived records are reported apart. */
export async function countOrganizationPets(slug: string) {
  const { organization } = await requireOrganizationRole(slug, 'member');
  const inOrganization = eq(petsTable.organizationId, organization.id);
  const [rows, archived] = await Promise.all([
    db
      .select({ status: petsTable.status, count: count() })
      .from(petsTable)
      .where(and(inOrganization, isNull(petsTable.archivedAt)))
      .groupBy(petsTable.status),
    db.$count(petsTable, and(inOrganization, isNotNull(petsTable.archivedAt))),
  ]);
  const byStatus: Partial<Record<PetStatus, number>> = {};
  for (const row of rows) byStatus[row.status] = row.count;
  return { all: rows.reduce((total, row) => total + row.count, 0), archived, byStatus };
}

export async function getOrganizationPet(slug: string, petId: string) {
  const { organization } = await requireOrganizationRole(slug, 'member');
  const [row] = await db
    .select({ pet: petsTable, cityName: citiesTable.name })
    .from(petsTable)
    .leftJoin(citiesTable, eq(petsTable.cityId, citiesTable.id))
    .where(and(eq(petsTable.id, petId), eq(petsTable.organizationId, organization.id)));
  return row ? { ...row.pet, cityName: row.cityName } : null;
}
