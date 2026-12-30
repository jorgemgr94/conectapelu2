import { eq } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { db } from '@/db';
import { petsTable } from '@/db/schema';
import { hasFavorites, isFavorite, listFavorites } from '@/server/queries/favorites';
import { createOrganization, createPet, createUser } from '@/test/factories';
import { signInAs, signOut } from '@/test/session';
import { setFavorite } from './favorites';

const names = async () => (await listFavorites()).data.map((pet) => pet.name);

it('requires an active account', async () => {
  const pet = await createPet(await createOrganization());
  expect(await setFavorite(pet.id, true)).toMatchObject({ code: 'unauthenticated' });
  await expect(listFavorites()).rejects.toMatchObject({ code: 'unauthenticated' });
  expect(await isFavorite(pet.id)).toBe(false);

  signInAs(await createUser({ status: 'inactive' }));
  expect(await setFavorite(pet.id, true)).toMatchObject({ code: 'forbidden' });
});

it('saves once and removes, also when repeated or simultaneous', async () => {
  const pet = await createPet(await createOrganization());
  signInAs(await createUser());
  const results = await Promise.all([setFavorite(pet.id, true), setFavorite(pet.id, true)]);
  expect(results).toMatchObject([{ ok: true }, { ok: true }]);
  expect(await names()).toEqual(['Luna']);
  expect(await isFavorite(pet.id)).toBe(true);

  for (let i = 0; i < 2; i++) expect(await setFavorite(pet.id, false)).toMatchObject({ ok: true });
  expect(await names()).toEqual([]);
});

it('keeps each person’s favorites apart', async () => {
  const pet = await createPet(await createOrganization());
  const owner = await createUser();
  signInAs(owner);
  await setFavorite(pet.id, true);

  signInAs(await createUser());
  expect(await names()).toEqual([]);
  await setFavorite(pet.id, false);
  signOut();
  signInAs(owner);
  expect(await names()).toEqual(['Luna']);
});

it('neither saves nor shows a pet the public cannot see', async () => {
  const organization = await createOrganization();
  const hidden = await createPet(organization, { status: 'in_review' });
  const pet = await createPet(organization);
  signInAs(await createUser());
  for (const id of [hidden.id, 'missing']) {
    expect(await setFavorite(id, true)).toMatchObject({ code: 'not_found' });
  }

  await setFavorite(pet.id, true);
  await db.update(petsTable).set({ status: 'adopted' }).where(eq(petsTable.id, pet.id));
  expect(await listFavorites()).toMatchObject({ data: [], pagination: { total: 0 } });
});

it('tells an empty list from one whose pets are not public now', async () => {
  await expect(hasFavorites()).rejects.toMatchObject({ code: 'unauthenticated' });
  const pet = await createPet(await createOrganization());
  const person = await createUser();
  signInAs(person);
  expect(await hasFavorites()).toBe(false);

  await setFavorite(pet.id, true);
  await db.update(petsTable).set({ status: 'reserved' }).where(eq(petsTable.id, pet.id));
  expect(await names()).toEqual([]);
  expect(await hasFavorites()).toBe(true);

  signInAs(await createUser());
  expect(await hasFavorites()).toBe(false);
  signInAs(person);
  await db.update(petsTable).set({ status: 'active' }).where(eq(petsTable.id, pet.id));
  expect(await names()).toEqual(['Luna']);
});

it.each([
  [1, true],
  ['a'.repeat(101), true],
  ['x', 'yes'],
])('rejects invalid data', async (id, saved) => {
  signInAs(await createUser());
  expect(await setFavorite(id, saved)).toMatchObject({ code: 'invalid' });
});
