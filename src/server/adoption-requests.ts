import 'server-only';

import { and, eq, inArray, type SQL } from 'drizzle-orm';
import { type AdoptionRequest, adoptionRequestsTable } from '@/db/schema';
import { type AdoptionRequestStatus, openRequestStatuses } from '@/lib/adoption-requests';
import type { PetStatus } from '@/lib/pets';
import { ActionError } from './action';
import { recordAudit, type Transaction } from './audit';
import { notifyRequestChange } from './notifications';
import { lockPet } from './pet-lock';

/**
 * Locks a request and its pet. The pet always goes first, so two operations on the same pet wait for
 * each other instead of deadlocking. `filter` must include who may touch the request.
 */
export async function lockRequest(tx: Transaction, filter: SQL | undefined) {
  const [found] = await tx.select().from(adoptionRequestsTable).where(filter);
  if (!found) throw new ActionError('not_found');
  const pet = await lockPet(tx, found.organizationId, found.petId);
  // Read again: the request may have changed while waiting for the pet.
  const [request] = await tx.select().from(adoptionRequestsTable).where(filter).for('update');
  if (!request) throw new ActionError('not_found');
  return { pet, request };
}

/** The only way to change the status of a request. Check first that the change is allowed. */
export async function moveRequest(
  tx: Transaction,
  {
    actorId,
    request,
    to,
  }: {
    actorId: string;
    request: AdoptionRequest;
    to: AdoptionRequestStatus;
  },
): Promise<void> {
  await tx
    .update(adoptionRequestsTable)
    .set({ status: to, updatedBy: actorId, updatedAt: new Date().toISOString() })
    .where(eq(adoptionRequestsTable.id, request.id));
  await recordAudit(tx, {
    actorId,
    action: 'adoption_request.status_changed',
    entity: 'adoption_request',
    entityId: request.id,
    organizationId: request.organizationId,
    change: { from: request.status, to },
  });
  await notifyRequestChange(tx, { actorId, request: { ...request, status: to } });
}

/** What happens to an open request when its pet moves. Undefined leaves it as it is. */
function settledStatus(
  request: AdoptionRequestStatus,
  pet: PetStatus | 'archived',
): AdoptionRequestStatus | undefined {
  if (pet === 'adopted') return request === 'approved' ? 'completed' : 'rejected';
  if (pet === 'deceased' || pet === 'archived') return 'rejected';
  // The reservation ended without an adoption, so the approval no longer holds.
  if (pet !== 'reserved' && request === 'approved') return 'in_review';
}

/**
 * Closes or reopens the requests of a pet that moved, so nobody waits for a pet that is gone.
 * `movePet` calls it, and so does archiving. The pet must be locked.
 */
export async function settleRequests(
  tx: Transaction,
  { actorId, petId, to }: { actorId: string; petId: string; to: PetStatus | 'archived' },
): Promise<void> {
  const requests = await tx
    .select()
    .from(adoptionRequestsTable)
    .where(
      and(
        eq(adoptionRequestsTable.petId, petId),
        inArray(adoptionRequestsTable.status, openRequestStatuses),
      ),
    )
    .for('update');
  for (const request of requests) {
    const next = settledStatus(request.status, to);
    if (next) await moveRequest(tx, { actorId, request, to: next });
  }
}
