import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { auditEventsTable, citiesTable, type Organization, petsTable } from '@/db/schema';
import { nextPetStatuses } from '@/lib/pet-status';
import { petStatuses } from '@/lib/pets';
import { countOrganizationMembers } from '@/server/queries/members';
import {
  countOrganizationPets,
  getOrganizationPet,
  listOrganizationPets,
} from '@/server/queries/organization-pets';
import { getPublicPet } from '@/server/queries/public-pets';
import {
  addMember,
  createOrganization,
  createPet as createTestPet,
  createUser,
} from '@/test/factories';
import { signInAs } from '@/test/session';
import { changePetStatus, createPet, setPetArchived, updatePet, updatePetImage } from './pets';

const storage = vi.hoisted(() => ({ upload: vi.fn(), remove: vi.fn() }));
vi.mock('@/server/auth-admin', () => ({
  getAdminClient: () => ({ storage: { from: () => storage } }),
}));
const photo = () => {
  const form = new FormData();
  form.set('image', new File([new Uint8Array([0xff, 0xd8, 0xff])], 'a.jpg'));
  return form;
};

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
};
const find = (id: string) => db.query.petsTable.findFirst({ where: eq(petsTable.id, id) });

let organization: Organization;
beforeEach(async () => {
  organization = await createOrganization();
  storage.upload.mockReset().mockResolvedValue({ error: null });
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
    expect(await updatePetImage(organization.slug, pet.id, photo())).toMatchObject({
      code: 'forbidden',
    });
    expect(storage.upload).not.toHaveBeenCalled();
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
    expect(await updatePetImage(organization.slug, foreign.id, photo())).toMatchObject({
      code: 'not_found',
    });
    expect(storage.upload).not.toHaveBeenCalled();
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
    ['image', 'https://example.com/a.jpg'],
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

  it('stores a photo for its own pet', async () => {
    const pet = await createTestPet(organization);
    expect(await updatePetImage(organization.slug, pet.id, photo())).toMatchObject({ ok: true });
    expect((await find(pet.id))?.image).toContain(`/pet-images/${pet.id}/`);
  });

  it('filters and counts only its own pets', async () => {
    const other = await createOrganization();
    await createTestPet(other, { name: 'Ajeno' });
    await createTestPet(other, { name: 'Ajeno', status: 'reserved' });
    await createTestPet(other, { name: 'Ajeno', archivedAt: new Date().toISOString() });
    await createTestPet(organization, { name: 'Uno' });
    await createTestPet(organization, { name: 'Dos', status: 'reserved' });
    await createTestPet(organization, { archivedAt: new Date().toISOString() });

    expect(await countOrganizationPets(organization.slug)).toEqual({
      all: 2,
      archived: 1,
      byStatus: { active: 1, reserved: 1 },
    });
    const names = async (search?: string) =>
      (await listOrganizationPets(organization.slug, { filters: { search } })).data.map(
        (pet) => pet.name,
      );
    expect((await names()).sort()).toEqual(['Dos', 'Uno']);
    expect(await names('Ajeno')).toEqual([]);
    const reserved = await listOrganizationPets(organization.slug, {
      filters: { status: 'reserved' },
    });
    expect(reserved.data.map((pet) => pet.name)).toEqual(['Dos']);
    const archived = await listOrganizationPets(organization.slug, { filters: { archived: true } });
    expect(archived.pagination.total).toBe(1);
  });
});

describe('status and archive', () => {
  const eventsOf = (id: string) =>
    db.query.auditEventsTable.findMany({ where: eq(auditEventsTable.entityId, id) });

  it('accepts only the changes of the table', async () => {
    const { user } = await addMember(organization, 'reviewer');
    signInAs(user);
    for (const from of petStatuses) {
      const allowed = nextPetStatuses(from, { isAppAdmin: false });
      for (const to of petStatuses) {
        const pet = await createTestPet(organization, { status: from });
        const result = await changePetStatus(organization.slug, pet.id, to);
        expect({ from, to, ok: result.ok }).toEqual({ from, to, ok: allowed.includes(to) });
        expect(await find(pet.id)).toMatchObject({ status: result.ok ? to : from });
        expect(await eventsOf(pet.id)).toHaveLength(result.ok ? 1 : 0);
      }
    }
  });

  it('lets only a platform administrator correct a pet marked as deceased', async () => {
    const pet = await createTestPet(organization, { status: 'deceased' });
    signInAs((await addMember(organization, 'org_admin')).user);
    expect(await changePetStatus(organization.slug, pet.id, 'in_review')).toMatchObject({
      code: 'conflict',
      fieldErrors: { status: 'status_not_allowed' },
    });
    signInAs(await createUser({ role: 'app_admin' }));
    expect(await changePetStatus(organization.slug, pet.id, 'in_review')).toMatchObject({
      ok: true,
    });
    expect(await eventsOf(pet.id)).toMatchObject([{ change: { from: 'deceased' } }]);
  });

  it('lets only one of two simultaneous changes win', async () => {
    const pet = await createTestPet(organization);
    signInAs((await addMember(organization, 'reviewer')).user);
    const results = await Promise.all([
      changePetStatus(organization.slug, pet.id, 'reserved'),
      changePetStatus(organization.slug, pet.id, 'in_review'),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
  });

  it('archives and restores without deleting, only as an administrator', async () => {
    const pet = await createTestPet(organization);
    signInAs((await addMember(organization, 'reviewer')).user);
    expect(await setPetArchived(organization.slug, pet.id, true)).toMatchObject({
      code: 'forbidden',
    });

    signInAs((await addMember(organization, 'org_admin')).user);
    await setPetArchived(organization.slug, pet.id, true);
    expect(await getPublicPet(pet.id)).toBeNull();
    expect(await changePetStatus(organization.slug, pet.id, 'reserved')).toMatchObject({
      code: 'conflict',
    });
    await setPetArchived(organization.slug, pet.id, false);
    expect(await getPublicPet(pet.id)).toMatchObject({ id: pet.id });
    expect((await eventsOf(pet.id)).map((event) => event.action).sort()).toEqual([
      'pet.archived',
      'pet.restored',
    ]);

    const reserved = await createTestPet(organization, { status: 'reserved' });
    expect(await setPetArchived(organization.slug, reserved.id, true)).toMatchObject({
      fieldErrors: { status: 'reserved_pet' },
    });
  });

  it('refuses members and other organizations', async () => {
    const pet = await createTestPet(organization);
    signInAs((await addMember(organization, 'member')).user);
    expect(await changePetStatus(organization.slug, pet.id, 'reserved')).toMatchObject({
      code: 'forbidden',
    });
    const other = await createOrganization();
    signInAs((await addMember(other, 'org_admin')).user);
    expect(await changePetStatus(other.slug, pet.id, 'reserved')).toMatchObject({
      code: 'not_found',
    });
    expect(await setPetArchived(other.slug, pet.id, true)).toMatchObject({ code: 'not_found' });
    expect(await find(pet.id)).toEqual(pet);
  });
});
