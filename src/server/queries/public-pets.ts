import 'server-only';

import { and, count, desc, eq, getTableColumns, ilike, isNull, ne, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { citiesTable, organizationsTable, petsTable } from '@/db/schema';
import type { PetFilters } from '@/lib/pets';
import {
  buildPaginationMeta,
  normalizePagination,
  type PaginatedResult,
  type QueryOptions,
} from '@/lib/types';
import { containsPattern } from '../search';

const { id, name, species, breed, birthDate, sex, size, color, description, temperament, image } =
  getTableColumns(petsTable);

/** Only fields meant for everyone. Audit columns and internal states stay out. */
const publicFields = {
  id,
  name,
  species,
  breed,
  birthDate,
  sex,
  size,
  color,
  description,
  temperament,
  image,
  cityName: citiesTable.name,
  organizationName: organizationsTable.name,
};

/** The one rule for what the public can see. Every query in this file must include it. */
const isPublic = and(
  eq(petsTable.status, 'active'),
  isNull(petsTable.archivedAt),
  eq(organizationsTable.status, 'active'),
);

function wherePublic(filters: PetFilters = {}) {
  const pattern = filters.search && containsPattern(filters.search);
  return and(
    isPublic,
    filters.species && eq(petsTable.species, filters.species),
    filters.sex && eq(petsTable.sex, filters.sex),
    filters.size && eq(petsTable.size, filters.size),
    filters.cityId ? eq(petsTable.cityId, filters.cityId) : undefined,
    pattern
      ? or(
          ilike(petsTable.name, pattern),
          ilike(petsTable.breed, pattern),
          ilike(petsTable.description, pattern),
          ilike(citiesTable.name, pattern),
        )
      : undefined,
  );
}

function selectPublicPets() {
  return db
    .select(publicFields)
    .from(petsTable)
    .innerJoin(organizationsTable, eq(petsTable.organizationId, organizationsTable.id))
    .leftJoin(citiesTable, eq(petsTable.cityId, citiesTable.id))
    .$dynamic();
}

export type PublicPet = Awaited<ReturnType<typeof selectPublicPets>>[number];

export async function listPublicPets(
  options?: QueryOptions<PetFilters>,
): Promise<PaginatedResult<PublicPet>> {
  const pagination = normalizePagination(options);
  const where = wherePublic(options?.filters);

  const [total, data] = await Promise.all([
    countPublicPets(options?.filters),
    selectPublicPets()
      .where(where)
      .orderBy(desc(petsTable.createdAt), desc(petsTable.id))
      .limit(pagination.limit)
      .offset((pagination.page - 1) * pagination.limit),
  ]);
  return { data, pagination: buildPaginationMeta(total, pagination) };
}

export async function countPublicPets(filters?: PetFilters): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(petsTable)
    .innerJoin(organizationsTable, eq(petsTable.organizationId, organizationsTable.id))
    .leftJoin(citiesTable, eq(petsTable.cityId, citiesTable.id))
    .where(wherePublic(filters));
  return row.count;
}

export async function getPublicPet(petId: string): Promise<PublicPet | null> {
  const [pet] = await selectPublicPets().where(and(isPublic, eq(petsTable.id, petId)));
  return pet ?? null;
}

export async function listFeaturedPets(
  limit: number,
  { excludeId, ...filters }: PetFilters & { excludeId?: string } = {},
): Promise<PublicPet[]> {
  return selectPublicPets()
    .where(and(wherePublic(filters), excludeId ? ne(petsTable.id, excludeId) : undefined))
    .orderBy(sql`random()`)
    .limit(limit);
}

export async function listPublicCities() {
  return db
    .select({ id: citiesTable.id, name: citiesTable.name, count: count() })
    .from(petsTable)
    .innerJoin(organizationsTable, eq(petsTable.organizationId, organizationsTable.id))
    .innerJoin(citiesTable, eq(petsTable.cityId, citiesTable.id))
    .where(isPublic)
    .groupBy(citiesTable.id, citiesTable.name)
    .orderBy(desc(count()), citiesTable.name);
}

export async function countPublicPetsBySpecies() {
  const rows = await db
    .select({ species: petsTable.species, count: count() })
    .from(petsTable)
    .innerJoin(organizationsTable, eq(petsTable.organizationId, organizationsTable.id))
    .where(isPublic)
    .groupBy(petsTable.species);

  const counts = { dog: 0, cat: 0 };
  for (const row of rows) counts[row.species] = row.count;
  return counts;
}
