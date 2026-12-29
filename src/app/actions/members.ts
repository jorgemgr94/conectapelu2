'use server';

import { and, eq, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { organizationMembersTable, organizationsTable, usersTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { idSchema } from '@/lib/schemas/fields';
import { addMemberSchema, memberRoleSchema } from '@/lib/schemas/member';
import { ActionError, isUniqueViolation, parseInput, runAction } from '@/server/action';
import { requireOrganizationRole } from '@/server/organization-access';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function addMember(slug: unknown, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const { actor, organization } = await requireOrganizationRole(
      parseInput(idSchema, slug),
      'org_admin',
    );
    const { email, role } = parseInput(addMemberSchema, input);

    const user = await db.query.usersTable.findFirst({
      columns: { id: true },
      where: and(eq(usersTable.email, email), eq(usersTable.status, 'active')),
    });
    if (!user) throw new ActionError('not_found', { email: 'account_not_found' });

    try {
      await db.insert(organizationMembersTable).values({
        id: crypto.randomUUID(),
        organizationId: organization.id,
        userId: user.id,
        role,
        createdBy: actor.id,
        updatedBy: actor.id,
      });
    } catch (error) {
      if (isUniqueViolation(error, 'unique_user_organization')) {
        throw new ActionError('conflict', { email: 'already_member' });
      }
      throw error;
    }
    revalidatePath(`/org/${organization.slug}/members`);
    return undefined;
  });
}

export async function changeMemberRole(
  slug: unknown,
  memberId: unknown,
  role: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { actor, organization } = await requireOrganizationRole(
      parseInput(idSchema, slug),
      'org_admin',
    );
    const id = parseInput(idSchema, memberId);
    const nextRole = parseInput(memberRoleSchema, role);

    await db.transaction(async (tx) => {
      const member = await lockMember(tx, organization.id, id);
      if (nextRole !== 'org_admin') await requireAnotherAdmin(tx, organization.id, member);
      await tx
        .update(organizationMembersTable)
        .set({ role: nextRole, updatedBy: actor.id, updatedAt: new Date().toISOString() })
        .where(inOrganization(organization.id, id));
    });
    revalidatePath(`/org/${organization.slug}/members`);
    return undefined;
  });
}

export async function removeMember(slug: unknown, memberId: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const { organization } = await requireOrganizationRole(parseInput(idSchema, slug), 'org_admin');
    const id = parseInput(idSchema, memberId);

    await db.transaction(async (tx) => {
      const member = await lockMember(tx, organization.id, id);
      await requireAnotherAdmin(tx, organization.id, member);
      await tx.delete(organizationMembersTable).where(inOrganization(organization.id, id));
    });
    revalidatePath(`/org/${organization.slug}/members`);
    return undefined;
  });
}

const inOrganization = (organizationId: string, memberId: string) =>
  and(
    eq(organizationMembersTable.id, memberId),
    eq(organizationMembersTable.organizationId, organizationId),
  );

/** Locks the organization first, so changes to its team happen one at a time. */
async function lockMember(tx: Transaction, organizationId: string, memberId: string) {
  await tx
    .select({ id: organizationsTable.id })
    .from(organizationsTable)
    .where(eq(organizationsTable.id, organizationId))
    .for('update');
  const member = await tx.query.organizationMembersTable.findFirst({
    where: inOrganization(organizationId, memberId),
  });
  if (!member) throw new ActionError('not_found');
  return member;
}

async function requireAnotherAdmin(
  tx: Transaction,
  organizationId: string,
  member: typeof organizationMembersTable.$inferSelect,
) {
  if (member.role !== 'org_admin') return;
  const [other] = await tx
    .select({ id: organizationMembersTable.id })
    .from(organizationMembersTable)
    .innerJoin(usersTable, eq(usersTable.id, organizationMembersTable.userId))
    .where(
      and(
        eq(organizationMembersTable.organizationId, organizationId),
        eq(organizationMembersTable.role, 'org_admin'),
        // An inactive account cannot manage the organization.
        eq(usersTable.status, 'active'),
        ne(organizationMembersTable.id, member.id),
      ),
    )
    .limit(1);
  if (!other) throw new ActionError('conflict', { role: 'last_admin' });
}
