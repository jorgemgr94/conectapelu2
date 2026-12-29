import 'server-only';

import { and, count, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from '@/db';
import { type Organization, organizationsTable } from '@/db/schema';
import {
  buildPaginationMeta,
  normalizePagination,
  type PaginatedResult,
  type QueryOptions,
} from '@/lib/types';
import { requireAppAdmin } from '../access';
import { containsPattern } from '../search';

export interface OrganizationFilters {
  search?: string;
  status?: Organization['status'];
}

function whereOrganizations({ search, status }: OrganizationFilters) {
  const pattern = search && containsPattern(search);
  return and(
    status && eq(organizationsTable.status, status),
    pattern
      ? or(
          ilike(organizationsTable.name, pattern),
          ilike(organizationsTable.slug, pattern),
          ilike(organizationsTable.description, pattern),
        )
      : undefined,
  );
}

export async function listOrganizations(
  options?: QueryOptions<OrganizationFilters>,
): Promise<PaginatedResult<Organization>> {
  await requireAppAdmin();
  const pagination = normalizePagination(options);
  const where = whereOrganizations(options?.filters ?? {});

  const [total, data] = await Promise.all([
    db.$count(organizationsTable, where),
    db
      .select()
      .from(organizationsTable)
      .where(where)
      .orderBy(desc(organizationsTable.createdAt), desc(organizationsTable.id))
      .limit(pagination.limit)
      .offset((pagination.page - 1) * pagination.limit),
  ]);
  return { data, pagination: buildPaginationMeta(total, pagination) };
}

export async function countOrganizationsByStatus(
  filters: Pick<OrganizationFilters, 'search'> = {},
) {
  await requireAppAdmin();
  const rows = await db
    .select({ status: organizationsTable.status, count: count() })
    .from(organizationsTable)
    .where(whereOrganizations(filters))
    .groupBy(organizationsTable.status);

  const counts = { all: 0, pending: 0, active: 0, suspended: 0 };
  for (const row of rows) {
    counts[row.status] = row.count;
    counts.all += row.count;
  }
  return counts;
}

export async function getOrganization(id: string): Promise<Organization | null> {
  await requireAppAdmin();
  const organization = await db.query.organizationsTable.findFirst({
    where: eq(organizationsTable.id, id),
  });
  return organization ?? null;
}
