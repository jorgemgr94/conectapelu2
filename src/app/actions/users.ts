'use server';

import { eq, or } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { usersTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { idSchema, versionSchema } from '@/lib/schemas/fields';
import { createUserSchema, updateUserSchema } from '@/lib/schemas/user';
import { requireAppAdmin } from '@/server/access';
import { ActionError, isUniqueViolation, parseInput, runAction } from '@/server/action';
import { recordAudit } from '@/server/audit';
import { deleteAuthAccount, provisionAuthAccount } from '@/server/auth-admin';
import { parseImage, replaceImage } from '@/server/images';
import { logError } from '@/server/log';

export async function createUser(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const actor = await requireAppAdmin();
    const { password, ...profile } = parseInput(createUserSchema, input);

    const existing = await db.$count(usersTable, eq(usersTable.email, profile.email));
    if (existing > 0) throw new ActionError('conflict', { email: 'taken' });

    const account = await provisionAuthAccount(profile.email, password);
    try {
      await db.transaction(async (tx) => {
        await tx.insert(usersTable).values({ id: account.id, ...profile });
        await recordAudit(tx, {
          actorId: actor.id,
          action: 'user.created',
          entity: 'user',
          entityId: account.id,
          change: { role: profile.role, status: profile.status },
        });
      });
    } catch (error) {
      // Undo only what this request created. If that also fails, repeating the operation adopts
      // the account, and `pnpm auth:check` reports it meanwhile.
      if (account.created) {
        await deleteAuthAccount(account.id).catch((cleanupError) =>
          logError('account_without_profile', cleanupError, { accountId: account.id }),
        );
      }
      if (isUniqueViolation(error, 'users_email_unique')) {
        throw new ActionError('conflict', { email: 'taken' });
      }
      throw error;
    }

    revalidatePath('/admin/users');
    return { id: account.id };
  });
}

/** `version` is the one the administrator was editing. A newer one in the database is a conflict. */
export async function updateUser(
  id: unknown,
  version: unknown,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireAppAdmin();
    const userId = parseInput(idSchema, id);
    const editedVersion = parseInput(versionSchema, version);
    const data = parseInput(updateUserSchema, input);

    if (userId === actor.id) {
      if (data.role && data.role !== 'app_admin') {
        throw new ActionError('forbidden', { role: 'own_account' });
      }
      if (data.status === 'inactive') {
        throw new ActionError('forbidden', { status: 'own_account' });
      }
    }

    await db.transaction(async (tx) => {
      // Lock the administrator and the target in a stable order. Two administrators removing each
      // other at the same time cannot both succeed, so one always remains.
      const locked = await tx
        .select()
        .from(usersTable)
        .where(or(eq(usersTable.id, actor.id), eq(usersTable.id, userId)))
        .orderBy(usersTable.id)
        .for('update');
      const isAdmin = locked.some(
        (user) => user.id === actor.id && user.role === 'app_admin' && user.status === 'active',
      );
      if (!isAdmin) throw new ActionError('forbidden');

      const user = locked.find((row) => row.id === userId);
      if (!user) throw new ActionError('not_found');
      if (user.version !== editedVersion) throw new ActionError('conflict');

      await tx
        .update(usersTable)
        .set({ ...data, version: user.version + 1, updatedAt: new Date().toISOString() })
        .where(eq(usersTable.id, userId));
      for (const field of ['role', 'status'] as const) {
        const next = data[field];
        if (!next || next === user[field]) continue;
        await recordAudit(tx, {
          actorId: actor.id,
          action: `user.${field}_changed`,
          entity: 'user',
          entityId: userId,
          change: { from: user[field], to: next },
        });
      }
    });

    revalidatePath('/admin/users');
    return undefined;
  });
}

export async function updateUserAvatar(id: unknown, form: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await requireAppAdmin();
    const userId = parseInput(idSchema, id);
    const image = await parseImage(form);

    const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) });
    if (!user) throw new ActionError('not_found');

    await replaceImage({
      bucket: 'avatars',
      ownerId: user.id,
      image,
      previousUrl: user.avatar,
      save: async (avatar) => {
        await db
          .update(usersTable)
          .set({ avatar, updatedAt: new Date().toISOString() })
          .where(eq(usersTable.id, user.id));
      },
    });
    revalidatePath('/admin/users');
    return undefined;
  });
}
