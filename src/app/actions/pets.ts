'use server';

import { and, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { citiesTable, petsTable } from '@/db/schema';
import type { ActionResult } from '@/lib/action-result';
import { idSchema, versionSchema } from '@/lib/schemas/fields';
import { petSchema, petStatusSchema } from '@/lib/schemas/pet';
import { ActionError, parseInput, runAction } from '@/server/action';
import { settleRequests } from '@/server/adoption-requests';
import { recordAudit } from '@/server/audit';
import { parseImage, replaceImage } from '@/server/images';
import { holdOrganizationRole, requireOrganizationRole } from '@/server/organization-access';
import { lockPet } from '@/server/pet-lock';
import { movePet } from '@/server/pet-status';
import { endSponsorships } from '@/server/sponsorships';

async function requireCity(cityId: string | null) {
  if (cityId && (await db.$count(citiesTable, eq(citiesTable.id, cityId))) === 0) {
    throw new ActionError('invalid', { cityId: 'invalid' });
  }
}

/** New pets start as `submitted`: the public does not see them until someone activates them. */
export async function createPet(
  slug: unknown,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const { actor, organization } = await requireOrganizationRole(
      parseInput(idSchema, slug),
      'reviewer',
    );
    const data = parseInput(petSchema, input);
    await requireCity(data.cityId);

    const [pet] = await db.transaction(async (tx) => {
      await holdOrganizationRole(tx, { actor, organization }, 'reviewer');
      return tx
        .insert(petsTable)
        .values({
          id: crypto.randomUUID(),
          organizationId: organization.id,
          ...data,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .returning({ id: petsTable.id });
    });

    revalidatePath(`/org/${organization.slug}`, 'layout');
    return pet;
  });
}

/** `version` is the one the person was editing. A newer one in the database is a conflict. */
export async function updatePet(
  slug: unknown,
  petId: unknown,
  version: unknown,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { actor, organization } = await requireOrganizationRole(
      parseInput(idSchema, slug),
      'reviewer',
    );
    const id = parseInput(idSchema, petId);
    const editedVersion = parseInput(versionSchema, version);
    const data = parseInput(petSchema, input);
    await requireCity(data.cityId);

    const inOrganization = and(eq(petsTable.id, id), eq(petsTable.organizationId, organization.id));
    const updated = await db.transaction(async (tx) => {
      await holdOrganizationRole(tx, { actor, organization }, 'reviewer');
      return tx
        .update(petsTable)
        .set({
          ...data,
          version: sql`${petsTable.version} + 1`,
          updatedBy: actor.id,
          updatedAt: new Date().toISOString(),
        })
        .where(and(inOrganization, eq(petsTable.version, editedVersion)))
        .returning({ id: petsTable.id });
    });
    if (updated.length === 0) {
      const exists = (await db.$count(petsTable, inOrganization)) > 0;
      throw new ActionError(exists ? 'conflict' : 'not_found');
    }

    revalidatePath(`/org/${organization.slug}`, 'layout');
    revalidatePath(`/pets/${id}`);
    revalidatePath('/pets');
    return undefined;
  });
}

export async function updatePetImage(
  slug: unknown,
  petId: unknown,
  form: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { actor, organization } = await requireOrganizationRole(
      parseInput(idSchema, slug),
      'reviewer',
    );
    const id = parseInput(idSchema, petId);
    const image = await parseImage(form);

    const isTarget = and(eq(petsTable.id, id), eq(petsTable.organizationId, organization.id));
    const pet = await db.query.petsTable.findFirst({ where: isTarget });
    if (!pet) throw new ActionError('not_found');

    await replaceImage({
      bucket: 'pet-images',
      ownerId: pet.id,
      image,
      previousUrl: pet.image,
      save: (url) =>
        db.transaction(async (tx) => {
          await holdOrganizationRole(tx, { actor, organization }, 'reviewer');
          await tx
            .update(petsTable)
            .set({ image: url, updatedBy: actor.id, updatedAt: new Date().toISOString() })
            .where(isTarget);
        }),
    });
    revalidatePath('/', 'layout');
    return undefined;
  });
}

export async function changePetStatus(
  slug: unknown,
  petId: unknown,
  status: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { actor, organization } = await requireOrganizationRole(
      parseInput(idSchema, slug),
      'reviewer',
    );
    const id = parseInput(idSchema, petId);
    const to = parseInput(petStatusSchema, status);

    await db.transaction(async (tx) => {
      await holdOrganizationRole(tx, { actor, organization }, 'reviewer');
      const pet = await lockPet(tx, organization.id, id);
      await movePet(tx, { actor, pet, to });
    });
    revalidatePath('/', 'layout');
    return undefined;
  });
}

/** Archiving replaces deleting: the record leaves every list but can be restored. */
export async function setPetArchived(
  slug: unknown,
  petId: unknown,
  archived: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { actor, organization } = await requireOrganizationRole(
      parseInput(idSchema, slug),
      'org_admin',
    );
    const id = parseInput(idSchema, petId);
    const archive = parseInput(z.boolean(), archived);

    await db.transaction(async (tx) => {
      await holdOrganizationRole(tx, { actor, organization }, 'org_admin');
      const pet = await lockPet(tx, organization.id, id);
      if (archive === (pet.archivedAt !== null)) return;
      // A reserved pet has a person waiting for it.
      if (archive && pet.status === 'reserved') {
        throw new ActionError('conflict', { status: 'reserved_pet' });
      }
      const now = new Date().toISOString();
      await tx
        .update(petsTable)
        .set({
          archivedAt: archive ? now : null,
          version: pet.version + 1,
          updatedBy: actor.id,
          updatedAt: now,
        })
        .where(eq(petsTable.id, pet.id));
      await recordAudit(tx, {
        actorId: actor.id,
        action: archive ? 'pet.archived' : 'pet.restored',
        entity: 'pet',
        entityId: pet.id,
        organizationId: organization.id,
      });
      if (archive) {
        await settleRequests(tx, { actorId: actor.id, petId: pet.id, to: 'archived' });
        await endSponsorships(tx, actor.id, pet.id);
      }
    });
    revalidatePath('/', 'layout');
    return undefined;
  });
}
