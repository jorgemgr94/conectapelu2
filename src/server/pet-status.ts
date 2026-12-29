import 'server-only';

import { and, eq } from 'drizzle-orm';
import { type Pet, petsTable } from '@/db/schema';
import { nextPetStatuses } from '@/lib/pet-status';
import type { PetStatus } from '@/lib/pets';
import type { Actor } from './access';
import { ActionError } from './action';
import { recordAudit, type Transaction } from './audit';

/** Locks a pet of the organization until the transaction ends. */
export async function lockPet(
  tx: Transaction,
  organizationId: string,
  petId: string,
): Promise<Pet> {
  const [pet] = await tx
    .select()
    .from(petsTable)
    .where(and(eq(petsTable.id, petId), eq(petsTable.organizationId, organizationId)))
    .for('update');
  if (!pet) throw new ActionError('not_found');
  return pet;
}

/**
 * The only way to change the status of a pet. Every operation that moves a pet must use it, so the
 * allowed changes and their history stay in one place. Lock the pet first with `lockPet`.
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
}
