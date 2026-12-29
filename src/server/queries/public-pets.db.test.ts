import { beforeAll, expect, it } from 'vitest';
import { db } from '@/db';
import { citiesTable, type Pet } from '@/db/schema';
import { createOrganization, createPet } from '@/test/factories';
import {
  countPublicOrganizations,
  countPublicPets,
  countPublicPetsBySpecies,
  getPublicPet,
  listFeaturedPets,
  listPublicCities,
  listPublicPets,
} from './public-pets';

let visible: Pet;
const hidden: Pet[] = [];

beforeAll(async () => {
  const [city] = await db
    .insert(citiesTable)
    .values({ id: 'city', name: 'Mérida', state: 'Yucatán' })
    .returning();
  const active = await createOrganization();
  visible = await createPet(active, { cityId: city.id });

  const statuses = [
    'submitted',
    'in_review',
    'reserved',
    'adopted',
    'returned',
    'deceased',
  ] as const;
  for (const status of statuses) hidden.push(await createPet(active, { status, cityId: city.id }));
  hidden.push(await createPet(active, { archivedAt: new Date().toISOString(), cityId: city.id }));
  for (const status of ['pending', 'suspended'] as const) {
    hidden.push(await createPet(await createOrganization({ status }), { cityId: city.id }));
  }
});

it('shows only active pets of active organizations in every public query', async () => {
  expect((await listPublicPets()).data.map((pet) => pet.id)).toEqual([visible.id]);
  expect((await listFeaturedPets(20)).map((pet) => pet.id)).toEqual([visible.id]);
  expect(await countPublicPets()).toBe(1);
  expect(await countPublicOrganizations()).toBe(1);
  expect(await countPublicPetsBySpecies()).toEqual({ dog: 1, cat: 0 });
  expect(await listPublicCities()).toEqual([{ id: 'city', name: 'Mérida', count: 1 }]);
  expect(await getPublicPet(visible.id)).toMatchObject({ id: visible.id });
});

it('does not open a hidden pet by its id', async () => {
  for (const pet of hidden) expect(await getPublicPet(pet.id)).toBeNull();
});

it('returns no internal field', async () => {
  const pet = await getPublicPet(visible.id);
  for (const field of ['status', 'createdBy', 'updatedBy', 'organizationId', 'version']) {
    expect(pet).not.toHaveProperty(field);
  }
});

it('combines filters', async () => {
  const filters = { species: 'dog', size: 'medium', cityId: 'city', search: 'mérida' } as const;
  expect(await countPublicPets(filters)).toBe(1);
  expect(await countPublicPets({ ...filters, species: 'cat' })).toBe(0);
  expect(await listFeaturedPets(3, { excludeId: visible.id })).toEqual([]);
});
