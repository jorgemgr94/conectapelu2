import 'server-only';

import { and, eq, type SQL } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { db } from '@/db';
import { type Organization, organizationMembersTable, organizationsTable } from '@/db/schema';
import { hasRole, type OrganizationRole } from '@/lib/organization-roles';
import { type Actor, requireActor } from './access';
import { ActionError } from './action';
import { requirePageActor } from './page-access';

export interface OrganizationAccess {
  actor: Actor;
  organization: Organization;
  /** Platform administrators act with the highest role in every organization. */
  role: OrganizationRole;
}

async function findAccess(actor: Actor, organizationFilter: SQL): Promise<OrganizationAccess> {
  const [found] = await db
    .select({ organization: organizationsTable, role: organizationMembersTable.role })
    .from(organizationsTable)
    .leftJoin(
      organizationMembersTable,
      and(
        eq(organizationMembersTable.organizationId, organizationsTable.id),
        eq(organizationMembersTable.userId, actor.id),
      ),
    )
    .where(organizationFilter)
    .limit(1);

  if (found && actor.role === 'app_admin') {
    return { actor, organization: found.organization, role: 'org_admin' };
  }
  // The same answer for a missing, foreign or suspended organization reveals nothing about it.
  if (!found?.role || found.organization.status === 'suspended') throw new ActionError('not_found');
  return { actor, organization: found.organization, role: found.role };
}

function requireMinimum(access: OrganizationAccess, minimum: OrganizationRole) {
  if (!hasRole(access.role, minimum)) throw new ActionError('forbidden');
  return access;
}

const accessBySlug = cache(async (slug: string) =>
  findAccess(await requireActor(), eq(organizationsTable.slug, slug)),
);

/** For queries and actions of one organization's area. */
export async function requireOrganizationRole(slug: string, minimum: OrganizationRole) {
  return requireMinimum(await accessBySlug(slug), minimum);
}

/** For actions that start from a record and only know the id of its organization. */
export async function requireOrganizationRoleById(id: string, minimum: OrganizationRole) {
  return requireMinimum(
    await findAccess(await requireActor(), eq(organizationsTable.id, id)),
    minimum,
  );
}

/** Page guard: call it on the first line of every page under `/org/[slug]`. */
export async function requireOrganizationPage(slug: string, minimum: OrganizationRole = 'member') {
  await requirePageActor(`/org/${slug}/dashboard`);
  try {
    return await requireOrganizationRole(slug, minimum);
  } catch (error) {
    if (error instanceof ActionError) notFound();
    throw error;
  }
}
