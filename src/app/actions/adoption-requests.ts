'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { adoptionRequestsTable, organizationsTable, petsTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { isOpenRequest } from '@/lib/adoption-requests';
import { adoptionRequestSchema } from '@/lib/schemas/adoption-request';
import { idSchema } from '@/lib/schemas/fields';
import { requireActor } from '@/server/access';
import { ActionError, isUniqueViolation, parseInput, runAction } from '@/server/action';
import { lockRequest, moveRequest } from '@/server/adoption-requests';
import { recordAudit } from '@/server/audit';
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

        await tx.insert(adoptionRequestsTable).values({
          id: requestId,
          petId: id,
          organizationId: pet.organizationId,
          userId: actor.id,
          updatedBy: actor.id,
          ...data,
        });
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
