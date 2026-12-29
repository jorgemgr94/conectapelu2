'use server';

import { eq, or } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { usersTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { idSchema } from '@/lib/schemas/fields';
import { createUserSchema, updateUserSchema } from '@/lib/schemas/user';
import { requireAppAdmin } from '@/server/access';
import { ActionError, isUniqueViolation, parseInput, runAction } from '@/server/action';
import { deleteAuthAccount, provisionAuthAccount } from '@/server/auth-admin';
import { parseImage, replaceImage } from '@/server/images';

export async function createUser(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    await requireAppAdmin();
    const { password, ...profile } = parseInput(createUserSchema, input);

    const existing = await db.$count(usersTable, eq(usersTable.email, profile.email));
    if (existing > 0) throw new ActionError('conflict', { email: 'taken' });

    const account = await provisionAuthAccount(profile.email, password);
    try {
      await db.insert(usersTable).values({ id: account.id, ...profile });
    } catch (error) {
      // Undo only what this request created. If that also fails, repeating the operation adopts
      // the account, and `pnpm auth:check` reports it meanwhile.
      if (account.created) {
        await deleteAuthAccount(account.id).catch(() =>
          console.error('Sign-in account left without a profile', account.id),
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

export async function updateUser(id: unknown, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireAppAdmin();
    const userId = parseInput(idSchema, id);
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

      const updated = await tx
        .update(usersTable)
        .set({ ...data, updatedAt: new Date().toISOString() })
        .where(eq(usersTable.id, userId))
        .returning({ id: usersTable.id });
      if (updated.length === 0) throw new ActionError('not_found');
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
