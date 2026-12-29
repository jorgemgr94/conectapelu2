import 'server-only';

import { and, asc, count, desc, eq, getTableColumns, ilike, isNull, or } from 'drizzle-orm';
import { db } from '@/db';
import {
  type Organization,
  organizationMembersTable,
  organizationsTable,
  petsTable,
} from '@/db/schema';
import type { OrganizationSort } from '@/lib/organization-sort';
import type { PaginatedResult, QueryOptions } from '@/lib/types';
import { requireAppAdmin } from '../access';
import { paginate } from '../paginate';
import { containsPattern } from '../search';

export interface OrganizationFilters {
  search?: string;
  status?: Organization['status'];
  sort?: OrganizationSort;
}

const orderBy = {
  newest: desc(organizationsTable.createdAt),
  oldest: asc(organizationsTable.createdAt),
  name: asc(organizationsTable.name),
};

const totals = {
  members: db.$count(
    organizationMembersTable,
    eq(organizationMembersTable.organizationId, organizationsTable.id),
  ),
  pets: db.$count(
    petsTable,
    and(eq(petsTable.organizationId, organizationsTable.id), isNull(petsTable.archivedAt)),
  ),
};

export type OrganizationWithTotals = Organization & { members: number; pets: number };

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
): Promise<PaginatedResult<OrganizationWithTotals>> {
  await requireAppAdmin();
  const where = whereOrganizations(options?.filters ?? {});
  return paginate(
    options,
    () => db.$count(organizationsTable, where),
    ({ limit, offset }) =>
      db
        .select({ ...getTableColumns(organizationsTable), ...totals })
        .from(organizationsTable)
        .where(where)
        .orderBy(orderBy[options?.filters?.sort ?? 'newest'], desc(organizationsTable.id))
        .limit(limit)
        .offset(offset),
  );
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

export async function getOrganization(id: string): Promise<OrganizationWithTotals | null> {
  await requireAppAdmin();
  const [organization] = await db
    .select({ ...getTableColumns(organizationsTable), ...totals })
    .from(organizationsTable)
    .where(eq(organizationsTable.id, id));
  return organization ?? null;
}
