import { eq } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { db } from '@/db';
import { organizationsTable, petsTable } from '@/db/schema';
import { countFavorites, isFavorite, listFavorites } from '@/server/queries/favorites';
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

it('does not save a pet the public cannot see', async () => {
  const hidden = await createPet(await createOrganization(), { status: 'in_review' });
  signInAs(await createUser());
  for (const id of [hidden.id, 'missing']) {
    expect(await setFavorite(id, true)).toMatchObject({ code: 'not_found' });
  }
});

const details = {
  breed: 'Labrador',
  birthDate: '2024-01-15 00:00:00',
  image: 'https://example.test/a.jpg',
};

it.each([
  ['active', 'available', details],
  ['reserved', 'in_process', details],
  ['adopted', 'adopted', details],
  ['returned', 'unavailable', details],
  ['in_review', 'unavailable', details],
  ['submitted', 'unavailable', details],
  ['deceased', 'unavailable', null],
] as const)('keeps a saved pet that is %s, as %s', async (petStatus, status, shown) => {
  const pet = await createPet(await createOrganization(), details);
  signInAs(await createUser());
  await setFavorite(pet.id, true);
  await db.update(petsTable).set({ status: petStatus }).where(eq(petsTable.id, pet.id));

  // Exact on purpose: a new field could tell the person why the pet is not available.
  expect((await listFavorites()).data).toEqual([
    { id: pet.id, name: 'Luna', status, details: shown },
  ]);
  expect(await countFavorites()).toBe(1);

  expect(await setFavorite(pet.id, false)).toMatchObject({ ok: true });
  expect(await names()).toEqual([]);
});

it.each([
  'active',
  'reserved',
  'adopted',
] as const)('shows only the name of a saved pet that was %s when it was archived or its organization stopped', async (status) => {
  const organization = await createOrganization();
  const pet = await createPet(organization, details);
  signInAs(await createUser());
  await setFavorite(pet.id, true);
  const expected = [{ id: pet.id, name: 'Luna', status: 'unavailable', details: null }];

  const archivedAt = new Date().toISOString();
  await db.update(petsTable).set({ status, archivedAt }).where(eq(petsTable.id, pet.id));
  expect((await listFavorites()).data).toEqual(expected);

  await db.update(petsTable).set({ archivedAt: null }).where(eq(petsTable.id, pet.id));
  for (const stopped of ['suspended', 'pending'] as const) {
    await db
      .update(organizationsTable)
      .set({ status: stopped })
      .where(eq(organizationsTable.id, organization.id));
    expect((await listFavorites()).data).toEqual(expected);
  }
});

it.each([
  [1, true],
  ['a'.repeat(101), true],
  ['x', 'yes'],
])('rejects invalid data', async (id, saved) => {
  signInAs(await createUser());
  expect(await setFavorite(id, saved)).toMatchObject({ code: 'invalid' });
});
