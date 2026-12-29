import 'server-only';

import { and, asc, count, eq, ilike, or } from 'drizzle-orm';
import { db } from '@/db';
import { organizationMembersTable, usersTable } from '@/db/schema';
import type { OrganizationRole } from '@/lib/organization-roles';
import { requireOrganizationRole } from '../organization-access';
import { containsPattern } from '../search';

export interface MemberFilters {
  search?: string;
  role?: OrganizationRole;
}

export async function listMembers(slug: string, { search, role }: MemberFilters = {}) {
  const { organization } = await requireOrganizationRole(slug, 'member');
  const pattern = search && containsPattern(search);
  const inOrganization = eq(organizationMembersTable.organizationId, organization.id);

  const [members, countRows] = await Promise.all([
    db
      .select({
        id: organizationMembersTable.id,
        userId: organizationMembersTable.userId,
        role: organizationMembersTable.role,
        createdAt: organizationMembersTable.createdAt,
        user: {
          email: usersTable.email,
          firstName: usersTable.firstName,
          lastName: usersTable.lastName,
        },
      })
      .from(organizationMembersTable)
      .innerJoin(usersTable, eq(organizationMembersTable.userId, usersTable.id))
      .where(
        and(
          inOrganization,
          role && eq(organizationMembersTable.role, role),
          pattern
            ? or(
                ilike(usersTable.email, pattern),
                ilike(usersTable.firstName, pattern),
                ilike(usersTable.lastName, pattern),
              )
            : undefined,
        ),
      )
      .orderBy(asc(usersTable.firstName), asc(organizationMembersTable.id)),
    db
      .select({ role: organizationMembersTable.role, count: count() })
      .from(organizationMembersTable)
      .where(inOrganization)
      .groupBy(organizationMembersTable.role),
  ]);

  const counts = { all: 0, org_admin: 0, reviewer: 0, member: 0 };
  for (const row of countRows) {
    counts[row.role] = row.count;
    counts.all += row.count;
  }
  return { members, counts };
}

export async function countOrganizationMembers(slug: string): Promise<number> {
  const { organization } = await requireOrganizationRole(slug, 'member');
  return db.$count(
    organizationMembersTable,
    eq(organizationMembersTable.organizationId, organization.id),
  );
}
