'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { organizationsTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { idSchema } from '@/lib/schemas/fields';
import { organizationSchema, organizationStatusSchema } from '@/lib/schemas/organization';
import { requireAppAdmin } from '@/server/access';
import { ActionError, isUniqueViolation, parseInput, runAction } from '@/server/action';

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

export async function updateOrganization(id: unknown, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireAppAdmin();
    const organizationId = parseInput(idSchema, id);
    const data = parseInput(organizationSchema, input);

    const updated = await db
      .update(organizationsTable)
      .set({ ...data, updatedBy: actor.id, updatedAt: new Date().toISOString() })
      .where(eq(organizationsTable.id, organizationId))
      .returning({ id: organizationsTable.id })
      .catch(rethrowSlugConflict);
    if (updated.length === 0) throw new ActionError('not_found');

    revalidatePath('/admin/organizations');
    return undefined;
  });
}

/** Approves, suspends or reactivates. Organizations are never deleted. */
export async function setOrganizationStatus(id: unknown, status: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireAppAdmin();
    const organizationId = parseInput(idSchema, id);
    const nextStatus = parseInput(organizationStatusSchema, status);

    const updated = await db
      .update(organizationsTable)
      .set({ status: nextStatus, updatedBy: actor.id, updatedAt: new Date().toISOString() })
      .where(eq(organizationsTable.id, organizationId))
      .returning({ id: organizationsTable.id });
    if (updated.length === 0) throw new ActionError('not_found');

    // Suspending also hides the organization's pets from the public pages.
    revalidatePath('/', 'layout');
    return undefined;
  });
}
