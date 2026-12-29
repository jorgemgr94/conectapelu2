'use server';

import { and, eq, isNull, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { notificationsTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { idSchema } from '@/lib/schemas/fields';
import { requireActor } from '@/server/access';
import { parseInput, runAction } from '@/server/action';

/** Marks as read up to the newest notice on screen, so one that has just arrived stays unread. */
export async function markNotificationsRead(newestId: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireActor();
    const id = parseInput(idSchema, newestId);
    const own = eq(notificationsTable.userId, actor.id);
    const newest = db
      .select({ createdAt: notificationsTable.createdAt })
      .from(notificationsTable)
      .where(and(own, eq(notificationsTable.id, id)));

    await db
      .update(notificationsTable)
      .set({ readAt: new Date().toISOString() })
      .where(
        and(
          own,
          isNull(notificationsTable.readAt),
          sql`${notificationsTable.createdAt} <= ${newest}`,
        ),
      );
    revalidatePath('/', 'layout');
    return undefined;
  });
}
