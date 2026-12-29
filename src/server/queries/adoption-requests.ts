import 'server-only';

import { and, count, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { adoptionRequestsTable, organizationsTable, petsTable, usersTable } from '@/db/schema';
import { type AdoptionRequestStatus, openRequestStatuses } from '@/lib/adoption-requests';
import type { PaginationOptions, QueryOptions } from '@/lib/types';
import { getSession, requireActor } from '../access';
import { requireOrganizationRole } from '../organization-access';
import { paginate } from '../paginate';
import { containsPattern } from '../search';

/** The person's own requests. The pet stays visible to them even after it leaves the catalog. */
export async function listOwnRequests(options?: PaginationOptions) {
  const actor = await requireActor();
  const where = eq(adoptionRequestsTable.userId, actor.id);

  return paginate(
    options,
    () => db.$count(adoptionRequestsTable, where),
    ({ limit, offset }) =>
      db
        .select({
          id: adoptionRequestsTable.id,
          status: adoptionRequestsTable.status,
          createdAt: adoptionRequestsTable.createdAt,
          petName: petsTable.name,
          petImage: petsTable.image,
          organizationName: organizationsTable.name,
        })
        .from(adoptionRequestsTable)
        .innerJoin(petsTable, eq(adoptionRequestsTable.petId, petsTable.id))
        .innerJoin(
          organizationsTable,
          eq(adoptionRequestsTable.organizationId, organizationsTable.id),
        )
        .where(where)
        .orderBy(desc(adoptionRequestsTable.createdAt), desc(adoptionRequestsTable.id))
        .limit(limit)
        .offset(offset),
  );
}

/** Whether the person already has an open request for the pet. False for visitors. */
export async function hasOpenRequest(petId: string): Promise<boolean> {
  const session = await getSession();
  if (session.state !== 'active') return false;
  const found = await db.$count(
    adoptionRequestsTable,
    and(
      eq(adoptionRequestsTable.userId, session.actor.id),
      eq(adoptionRequestsTable.petId, petId),
      inArray(adoptionRequestsTable.status, openRequestStatuses),
    ),
  );
  return found > 0;
}

const applicant = {
  firstName: usersTable.firstName,
  lastName: usersTable.lastName,
  email: usersTable.email,
};

/** Requests hold contact data, so a `member`, who can only look around, does not see them. */
export async function listOrganizationRequests(
  slug: string,
  options?: QueryOptions<{ search?: string; status?: AdoptionRequestStatus }>,
) {
  const { organization } = await requireOrganizationRole(slug, 'reviewer');
  const { search, status } = options?.filters ?? {};
  const pattern = search && containsPattern(search);
  const where = and(
    eq(adoptionRequestsTable.organizationId, organization.id),
    status && eq(adoptionRequestsTable.status, status),
    pattern
      ? or(
          ilike(petsTable.name, pattern),
          ilike(usersTable.email, pattern),
          ilike(sql`${usersTable.firstName} || ' ' || ${usersTable.lastName}`, pattern),
        )
      : undefined,
  );

  return paginate(
    options,
    async () => {
      const [row] = await db
        .select({ count: count() })
        .from(adoptionRequestsTable)
        .innerJoin(petsTable, eq(adoptionRequestsTable.petId, petsTable.id))
        .innerJoin(usersTable, eq(adoptionRequestsTable.userId, usersTable.id))
        .where(where);
      return row.count;
    },
    ({ limit, offset }) =>
      db
        .select({
          id: adoptionRequestsTable.id,
          status: adoptionRequestsTable.status,
          createdAt: adoptionRequestsTable.createdAt,
          petName: petsTable.name,
          petImage: petsTable.image,
          ...applicant,
        })
        .from(adoptionRequestsTable)
        .innerJoin(petsTable, eq(adoptionRequestsTable.petId, petsTable.id))
        .innerJoin(usersTable, eq(adoptionRequestsTable.userId, usersTable.id))
        .where(where)
        .orderBy(desc(adoptionRequestsTable.createdAt), desc(adoptionRequestsTable.id))
        .limit(limit)
        .offset(offset),
  );
}

export async function countOrganizationRequests(slug: string) {
  const { organization } = await requireOrganizationRole(slug, 'reviewer');
  const rows = await db
    .select({ status: adoptionRequestsTable.status, count: count() })
    .from(adoptionRequestsTable)
    .where(eq(adoptionRequestsTable.organizationId, organization.id))
    .groupBy(adoptionRequestsTable.status);
  const byStatus: Partial<Record<AdoptionRequestStatus, number>> = {};
  for (const row of rows) byStatus[row.status] = row.count;
  return { all: rows.reduce((total, row) => total + row.count, 0), byStatus };
}

export async function getOrganizationRequest(slug: string, requestId: string) {
  const { organization } = await requireOrganizationRole(slug, 'reviewer');
  const [row] = await db
    .select({
      request: adoptionRequestsTable,
      pet: { id: petsTable.id, name: petsTable.name, status: petsTable.status },
      applicant,
    })
    .from(adoptionRequestsTable)
    .innerJoin(petsTable, eq(adoptionRequestsTable.petId, petsTable.id))
    .innerJoin(usersTable, eq(adoptionRequestsTable.userId, usersTable.id))
    .where(
      and(
        eq(adoptionRequestsTable.id, requestId),
        eq(adoptionRequestsTable.organizationId, organization.id),
      ),
    );
  return row ?? null;
}
