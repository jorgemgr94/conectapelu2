'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { adoptionRequestsTable, organizationsTable, petsTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import {
  type AdoptionRequestStatus,
  adoptionRequestStatuses,
  isOpenRequest,
  nextRequestStatuses,
} from '@/lib/adoption-requests';
import { adoptionRequestSchema } from '@/lib/schemas/adoption-request';
import { idSchema } from '@/lib/schemas/fields';
import { requireActor } from '@/server/access';
import { ActionError, isUniqueViolation, parseInput, runAction } from '@/server/action';
import { lockRequest, moveRequest } from '@/server/adoption-requests';
import { recordAudit } from '@/server/audit';
import { notifyRequestChange } from '@/server/notifications';
import { holdOrganizationRole, requireOrganizationRole } from '@/server/organization-access';
import { movePet } from '@/server/pet-status';
import { isPublic } from '@/server/queries/public-pets';

export async function submitAdoptionRequest(
  petId: unknown,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const actor = await requireActor();
    const id = parseInput(idSchema, petId);
    const data = parseInput(adoptionRequestSchema, input);
    const requestId = crypto.randomUUID();

    try {
      await db.transaction(async (tx) => {
        // The lock keeps the pet from being adopted or archived while the request is saved.
        const [pet] = await tx
          .select({ organizationId: petsTable.organizationId })
          .from(petsTable)
          .innerJoin(organizationsTable, eq(petsTable.organizationId, organizationsTable.id))
          .where(and(eq(petsTable.id, id), isPublic))
          .for('update', { of: petsTable });
        if (!pet) throw new ActionError('not_found');

        const request = {
          id: requestId,
          petId: id,
          organizationId: pet.organizationId,
          userId: actor.id,
          status: 'submitted' as const,
        };
        await tx.insert(adoptionRequestsTable).values({ ...request, updatedBy: actor.id, ...data });
        await notifyRequestChange(tx, { actorId: actor.id, request });
        await recordAudit(tx, {
          actorId: actor.id,
          action: 'adoption_request.submitted',
          entity: 'adoption_request',
          entityId: requestId,
          organizationId: pet.organizationId,
        });
      });
    } catch (error) {
      if (isUniqueViolation(error, 'adoption_requests_one_open')) {
        throw new ActionError('conflict', { petId: 'already_requested' });
      }
      throw error;
    }

    revalidatePath('/', 'layout');
    return { id: requestId };
  });
}

/** Withdrawing an approved request puts the pet back up for adoption. */
export async function withdrawAdoptionRequest(requestId: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireActor();
    const id = parseInput(idSchema, requestId);

    await db.transaction(async (tx) => {
      const { pet, request } = await lockRequest(
        tx,
        and(eq(adoptionRequestsTable.id, id), eq(adoptionRequestsTable.userId, actor.id)),
      );
      if (!isOpenRequest(request.status)) {
        throw new ActionError('conflict', { status: 'status_not_allowed' });
      }
      await moveRequest(tx, { actorId: actor.id, request, to: 'withdrawn' });
      if (request.status === 'approved' && pet.status === 'reserved') {
        await movePet(tx, { actor, pet, to: 'active' });
      }
    });

    revalidatePath('/', 'layout');
    return undefined;
  });
}

/**
 * Approving reserves the pet, and completing marks it as adopted and closes the other requests. The
 * pet and its requests change together or not at all.
 */
export async function reviewAdoptionRequest(
  slug: unknown,
  requestId: unknown,
  status: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { actor, organization } = await requireOrganizationRole(
      parseInput(idSchema, slug),
      'reviewer',
    );
    const id = parseInput(idSchema, requestId);
    const to = parseInput(z.enum(adoptionRequestStatuses), status);

    await db.transaction(async (tx) => {
      await holdOrganizationRole(tx, { actor, organization }, 'reviewer');
      const { pet, request } = await lockRequest(
        tx,
        and(
          eq(adoptionRequestsTable.id, id),
          eq(adoptionRequestsTable.organizationId, organization.id),
        ),
      );
      const allowed: readonly AdoptionRequestStatus[] = nextRequestStatuses[request.status];
      if (!allowed.includes(to)) {
        throw new ActionError('conflict', { status: 'status_not_allowed' });
      }

      // `movePet` completes the approved request and closes the rest.
      if (to === 'completed') return movePet(tx, { actor, pet, to: 'adopted' });
      if (to === 'approved') await movePet(tx, { actor, pet, to: 'reserved' });
      await moveRequest(tx, { actorId: actor.id, request, to });
      if (request.status === 'approved') await movePet(tx, { actor, pet, to: 'active' });
    });

    revalidatePath('/', 'layout');
    return undefined;
  });
}
