'use server';

import { and, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { organizationsTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { idSchema, versionSchema } from '@/lib/schemas/fields';
import { organizationSchema, organizationStatusSchema } from '@/lib/schemas/organization';
import { requireAppAdmin } from '@/server/access';
import { ActionError, isUniqueViolation, parseInput, runAction } from '@/server/action';
import { recordAudit } from '@/server/audit';

function rethrowSlugConflict(error: unknown): never {
  if (isUniqueViolation(error, 'organizations_slug_unique')) {
    throw new ActionError('conflict', { slug: 'taken' });
  }
  throw error;
}

export async function createOrganization(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const actor = await requireAppAdmin();
    const data = parseInput(organizationSchema, input);

    const [organization] = await db
      .insert(organizationsTable)
      .values({ id: crypto.randomUUID(), ...data, createdBy: actor.id, updatedBy: actor.id })
      .returning({ id: organizationsTable.id })
      .catch(rethrowSlugConflict);

    revalidatePath('/admin/organizations');
    return organization;
  });
}

/** `version` is the one the person was editing. A newer one in the database is a conflict. */
export async function updateOrganization(
  id: unknown,
  version: unknown,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireAppAdmin();
    const organizationId = parseInput(idSchema, id);
    const editedVersion = parseInput(versionSchema, version);
    const data = parseInput(organizationSchema, input);

    const isTarget = eq(organizationsTable.id, organizationId);
    const updated = await db
      .update(organizationsTable)
      .set({ ...data, ...edited(actor.id) })
      .where(and(isTarget, eq(organizationsTable.version, editedVersion)))
      .returning({ id: organizationsTable.id })
      .catch(rethrowSlugConflict);
    if (updated.length === 0) {
      const exists = (await db.$count(organizationsTable, isTarget)) > 0;
      throw new ActionError(exists ? 'conflict' : 'not_found');
    }

    revalidatePath('/', 'layout');
    return undefined;
  });
}

/** Approves, suspends or reactivates. Organizations are never deleted. */
export async function setOrganizationStatus(id: unknown, status: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireAppAdmin();
    const organizationId = parseInput(idSchema, id);
    const nextStatus = parseInput(organizationStatusSchema, status);

    await db.transaction(async (tx) => {
      const [organization] = await tx
        .select({ status: organizationsTable.status })
        .from(organizationsTable)
        .where(eq(organizationsTable.id, organizationId))
        .for('update');
      if (!organization) throw new ActionError('not_found');
      if (organization.status === nextStatus) return;

      await tx
        .update(organizationsTable)
        .set({ status: nextStatus, ...edited(actor.id) })
        .where(eq(organizationsTable.id, organizationId));
      await recordAudit(tx, {
        actorId: actor.id,
        action: 'organization.status_changed',
        entity: 'organization',
        entityId: organizationId,
        organizationId,
        change: { from: organization.status, to: nextStatus },
      });
    });

    // Suspending also hides the organization's pets from the public pages.
    revalidatePath('/', 'layout');
    return undefined;
  });
}

const edited = (actorId: string) => ({
  version: sql`${organizationsTable.version} + 1`,
  updatedBy: actorId,
  updatedAt: new Date().toISOString(),
});
