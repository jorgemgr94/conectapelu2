'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { organizationsTable, petsTable, sponsorshipsTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { idSchema } from '@/lib/schemas/fields';
import { sponsorshipSchema } from '@/lib/schemas/sponsorship';
import { requireActor } from '@/server/access';
import { ActionError, isUniqueViolation, parseInput, runAction } from '@/server/action';
import { recordAudit } from '@/server/audit';
import { isPublic } from '@/server/queries/public-pets';
import { closeSponsorships } from '@/server/sponsorships';

/** Records a monthly pledge. It charges nothing and takes no payment data. */
export async function sponsorPet(petId: unknown, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireActor();
    const id = parseInput(idSchema, petId);
    const { monthlyAmount } = parseInput(sponsorshipSchema, input);

    try {
      await db.transaction(async (tx) => {
        // The lock keeps the pet from being adopted while the pledge is saved.
        const [pet] = await tx
          .select({ organizationId: petsTable.organizationId })
          .from(petsTable)
          .innerJoin(organizationsTable, eq(petsTable.organizationId, organizationsTable.id))
          .where(and(eq(petsTable.id, id), isPublic))
          .for('update', { of: petsTable });
        if (!pet) throw new ActionError('not_found');

        const sponsorshipId = crypto.randomUUID();
        await tx.insert(sponsorshipsTable).values({
          id: sponsorshipId,
          petId: id,
          organizationId: pet.organizationId,
          userId: actor.id,
          monthlyAmount,
        });
        await recordAudit(tx, {
          actorId: actor.id,
          action: 'sponsorship.started',
          entity: 'sponsorship',
          entityId: sponsorshipId,
          organizationId: pet.organizationId,
        });
      });
    } catch (error) {
      if (isUniqueViolation(error, 'sponsorships_one_active')) {
        throw new ActionError('conflict', { petId: 'already_sponsored' });
      }
      throw error;
    }

    revalidatePath('/', 'layout');
    return undefined;
  });
}

export async function cancelSponsorship(sponsorshipId: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireActor();
    const id = parseInput(idSchema, sponsorshipId);
    const own = and(eq(sponsorshipsTable.id, id), eq(sponsorshipsTable.userId, actor.id));

    await db.transaction(async (tx) => {
      const closed = await closeSponsorships(tx, {
        actorId: actor.id,
        filter: own,
        to: 'cancelled',
      });
      if (closed > 0) return;
      const exists = (await tx.$count(sponsorshipsTable, own)) > 0;
      if (exists) throw new ActionError('conflict', { status: 'status_not_allowed' });
      throw new ActionError('not_found');
    });

    revalidatePath('/', 'layout');
    return undefined;
  });
}
