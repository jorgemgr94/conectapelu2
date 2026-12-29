import 'server-only';

import { and, count, desc, eq, sql, sum } from 'drizzle-orm';
import { db } from '@/db';
import { organizationsTable, petsTable, sponsorshipsTable, usersTable } from '@/db/schema';
import type { PaginationOptions } from '@/lib/types';
import { getSession, requireActor } from '../access';
import { requireOrganizationRole } from '../organization-access';
import { paginate } from '../paginate';

const fields = {
  id: sponsorshipsTable.id,
  status: sponsorshipsTable.status,
  monthlyAmount: sponsorshipsTable.monthlyAmount,
  createdAt: sponsorshipsTable.createdAt,
  petName: petsTable.name,
  petImage: petsTable.image,
};
// Active pledges first, then the newest.
const order = [
  sql`${sponsorshipsTable.status} <> 'active'`,
  desc(sponsorshipsTable.createdAt),
  desc(sponsorshipsTable.id),
];

export async function listOwnSponsorships(options?: PaginationOptions) {
  const actor = await requireActor();
  const where = eq(sponsorshipsTable.userId, actor.id);
  return paginate(
    options,
    () => db.$count(sponsorshipsTable, where),
    ({ limit, offset }) =>
      db
        .select({ ...fields, organizationName: organizationsTable.name })
        .from(sponsorshipsTable)
        .innerJoin(petsTable, eq(sponsorshipsTable.petId, petsTable.id))
        .innerJoin(organizationsTable, eq(sponsorshipsTable.organizationId, organizationsTable.id))
        .where(where)
        .orderBy(...order)
        .limit(limit)
        .offset(offset),
  );
}

/** Pledges hold contact data, so a `member`, who can only look around, does not see them. */
export async function listOrganizationSponsorships(slug: string, options?: PaginationOptions) {
  const { organization } = await requireOrganizationRole(slug, 'reviewer');
  const where = eq(sponsorshipsTable.organizationId, organization.id);
  return paginate(
    options,
    () => db.$count(sponsorshipsTable, where),
    ({ limit, offset }) =>
      db
        .select({
          ...fields,
          firstName: usersTable.firstName,
          lastName: usersTable.lastName,
          email: usersTable.email,
        })
        .from(sponsorshipsTable)
        .innerJoin(petsTable, eq(sponsorshipsTable.petId, petsTable.id))
        .innerJoin(usersTable, eq(sponsorshipsTable.userId, usersTable.id))
        .where(where)
        .orderBy(...order)
        .limit(limit)
        .offset(offset),
  );
}

/** Active pledges of the organization and their total per month. Nothing of it has been charged. */
export async function summarizeSponsorships(slug: string) {
  const { organization } = await requireOrganizationRole(slug, 'reviewer');
  const active = and(
    eq(sponsorshipsTable.organizationId, organization.id),
    eq(sponsorshipsTable.status, 'active'),
  );
  const [row] = await db
    .select({ count: count(), total: sum(sponsorshipsTable.monthlyAmount) })
    .from(sponsorshipsTable)
    .where(active);
  return { count: row.count, monthlyTotal: Number(row.total ?? 0) };
}

/** False for visitors, so public pages can call it. */
export async function isSponsoring(petId: string): Promise<boolean> {
  const session = await getSession();
  if (session.state !== 'active') return false;
  const found = await db.$count(
    sponsorshipsTable,
    and(
      eq(sponsorshipsTable.userId, session.actor.id),
      eq(sponsorshipsTable.petId, petId),
      eq(sponsorshipsTable.status, 'active'),
    ),
  );
  return found > 0;
}
