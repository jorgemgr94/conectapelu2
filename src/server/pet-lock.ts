import 'server-only';

import { and, eq } from 'drizzle-orm';
import { type Pet, petsTable } from '@/db/schema';
import { ActionError } from './action';
import type { Transaction } from './audit';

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
