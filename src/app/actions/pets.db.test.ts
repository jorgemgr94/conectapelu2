import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db';
import { citiesTable, type Organization, petsTable } from '@/db/schema';
import { countOrganizationMembers } from '@/server/queries/members';
import {
  countOrganizationPets,
  getOrganizationPet,
  listOrganizationPets,
} from '@/server/queries/organization-pets';
import {
  addMember,
  createOrganization,
  createPet as createTestPet,
  createUser,
} from '@/test/factories';
import { signInAs } from '@/test/session';
import { createPet, updatePet } from './pets';

const input = {
  name: 'Canela',
  species: 'cat',
  breed: '',
  birthDate: '2024-02-29',
  sex: 'female',
  size: 'small',
  color: 'Naranja',
  description: '',
  temperament: 'Tranquila',
  origin: 'rescue',
  cityId: '',
  image: '',
};
const find = (id: string) => db.query.petsTable.findFirst({ where: eq(petsTable.id, id) });

let organization: Organization;
beforeEach(async () => {
  organization = await createOrganization();
});

describe('access', () => {
  it('lets a member read but not change', async () => {
    const pet = await createTestPet(organization);
    signInAs((await addMember(organization, 'member')).user);

    expect(await createPet(organization.slug, input)).toEqual({ ok: false, code: 'forbidden' });
    expect(await updatePet(organization.slug, pet.id, 1, input)).toEqual({
      ok: false,
      code: 'forbidden',
    });
    expect(await getOrganizationPet(organization.slug, pet.id)).toMatchObject({ id: pet.id });
    expect(await find(pet.id)).toEqual(pet);
  });

  it('does not reach a pet of another organization, even with its id', async () => {
    const other = await createOrganization();
    const foreign = await createTestPet(other);
    signInAs((await addMember(organization, 'org_admin')).user);

    expect(await updatePet(organization.slug, foreign.id, 1, input)).toMatchObject({
      code: 'not_found',
    });
    expect(await updatePet(other.slug, foreign.id, 1, input)).toMatchObject({ code: 'not_found' });
    expect(await getOrganizationPet(organization.slug, foreign.id)).toBeNull();
    await expect(countOrganizationMembers(other.slug)).rejects.toMatchObject({ code: 'not_found' });
    await expect(listOrganizationPets(other.slug)).rejects.toMatchObject({ code: 'not_found' });
    expect(await find(foreign.id)).toEqual(foreign);
  });

  it('refuses visitors and people without a membership', async () => {
    expect(await createPet(organization.slug, input)).toMatchObject({ code: 'unauthenticated' });
    signInAs(await createUser());
    expect(await createPet(organization.slug, input)).toMatchObject({ code: 'not_found' });
    await expect(countOrganizationPets(organization.slug)).rejects.toMatchObject({
      code: 'not_found',
    });
  });
});

describe('as a reviewer', () => {
  let reviewerId: string;
  beforeEach(async () => {
    const { user } = await addMember(organization, 'reviewer');
    reviewerId = user.id;
    signInAs(user);
  });

  it('creates a pet that starts outside the public pages', async () => {
    const result = await createPet(organization.slug, input);
    if (!result.ok) throw new Error(result.code);
    expect(await find(result.data.id)).toMatchObject({
      organizationId: organization.id,
      status: 'submitted',
      breed: null,
      createdBy: reviewerId,
    });
  });

  it.each([
    ['organizationId', 'other'],
    ['status', 'active'],
    ['archivedAt', null],
    ['createdBy', 'other'],
  ])('does not accept a change to %s', async (field, value) => {
    const pet = await createTestPet(organization);
    expect(
      await updatePet(organization.slug, pet.id, 1, { ...input, [field]: value }),
    ).toMatchObject({ code: 'invalid' });
    expect(await find(pet.id)).toEqual(pet);
  });

  it.each([
    ['name', ' ', 'required'],
    ['birthDate', '2999-01-01', 'invalid_date'],
    ['birthDate', '2023-02-30', 'invalid'],
    ['species', 'bird', 'invalid'],
    ['image', 'http://example.com/a.jpg', 'invalid_url'],
    ['cityId', 'missing', 'invalid'],
  ])('reports %s = %s', async (field, value, code) => {
    expect(await createPet(organization.slug, { ...input, [field]: value })).toEqual({
      ok: false,
      code: 'invalid',
      fieldErrors: { [field]: code },
    });
  });

  it('saves with an existing city and reports an edit over an old version', async () => {
    const [city] = await db
      .insert(citiesTable)
      .values({ id: crypto.randomUUID(), name: 'Puebla', state: 'Puebla' })
      .returning();
    const pet = await createTestPet(organization);
    const data = { ...input, cityId: city.id };

    expect(await updatePet(organization.slug, pet.id, 1, data)).toMatchObject({ ok: true });
    expect(
      await updatePet(organization.slug, pet.id, 1, { ...data, name: 'Pisada' }),
    ).toMatchObject({ code: 'conflict' });
    expect(await find(pet.id)).toMatchObject({ name: 'Canela', version: 2, cityId: city.id });
  });

  it('filters and counts only its own pets', async () => {
    await createTestPet(await createOrganization());
    await createTestPet(organization, { name: 'Uno' });
    await createTestPet(organization, { name: 'Dos', status: 'reserved' });
    await createTestPet(organization, { archivedAt: new Date().toISOString() });

    expect(await countOrganizationPets(organization.slug)).toEqual({
      all: 2,
      archived: 1,
      byStatus: { active: 1, reserved: 1 },
    });
    const reserved = await listOrganizationPets(organization.slug, {
      filters: { status: 'reserved' },
    });
    expect(reserved.data.map((pet) => pet.name)).toEqual(['Dos']);
    const archived = await listOrganizationPets(organization.slug, { filters: { archived: true } });
    expect(archived.pagination.total).toBe(1);
  });
});
