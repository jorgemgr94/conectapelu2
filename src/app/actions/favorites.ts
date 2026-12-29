'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { favoritesTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { idSchema } from '@/lib/schemas/fields';
import { requireActor } from '@/server/access';
import { ActionError, parseInput, runAction } from '@/server/action';
import { getPublicPet } from '@/server/queries/public-pets';

/** States the wanted result instead of toggling, so repeating it never undoes it. */
export async function setFavorite(petId: unknown, saved: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireActor();
    const id = parseInput(idSchema, petId);

    if (parseInput(z.boolean(), saved)) {
      if (!(await getPublicPet(id))) throw new ActionError('not_found');
      await db.insert(favoritesTable).values({ userId: actor.id, petId: id }).onConflictDoNothing();
    } else {
      await db
        .delete(favoritesTable)
        .where(and(eq(favoritesTable.userId, actor.id), eq(favoritesTable.petId, id)));
    }

    revalidatePath('/user', 'layout');
    revalidatePath(`/pets/${id}`);
    return undefined;
  });
}
