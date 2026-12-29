import 'server-only';

import { eq } from 'drizzle-orm';
import { type Pet, petsTable } from '@/db/schema';
import { nextPetStatuses } from '@/lib/pet-status';
import type { PetStatus } from '@/lib/pets';
import type { Actor } from './access';
import { ActionError } from './action';
import { settleRequests } from './adoption-requests';
import { recordAudit, type Transaction } from './audit';
import { endSponsorships } from './sponsorships';

/**
 * The only way to change the status of a pet. Every operation that moves a pet must use it, so the
 * allowed changes, their history, the adoption requests and the sponsorships stay consistent. Lock the pet first with
 * `lockPet`.
 */
export async function movePet(
  tx: Transaction,
  { actor, pet, to }: { actor: Actor; pet: Pet; to: PetStatus },
): Promise<void> {
  const allowed = nextPetStatuses(pet.status, { isAppAdmin: actor.role === 'app_admin' });
  if (pet.archivedAt || !allowed.includes(to)) {
    throw new ActionError('conflict', { status: 'status_not_allowed' });
  }

  await tx
    .update(petsTable)
    .set({
      status: to,
      version: pet.version + 1,
      updatedBy: actor.id,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(petsTable.id, pet.id));
  await recordAudit(tx, {
    actorId: actor.id,
    action: 'pet.status_changed',
    entity: 'pet',
    entityId: pet.id,
    organizationId: pet.organizationId,
    change: { from: pet.status, to },
  });
  await settleRequests(tx, { actorId: actor.id, petId: pet.id, to });
  if (to === 'adopted' || to === 'deceased') await endSponsorships(tx, actor.id, pet.id);
}
