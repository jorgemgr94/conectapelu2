import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db';
import { auditEventsTable, type Organization, sponsorshipsTable } from '@/db/schema';
import {
  isSponsoring,
  listOrganizationSponsorships,
  listOwnSponsorships,
  summarizeSponsorships,
} from '@/server/queries/sponsorships';
import { addMember, createOrganization, createPet, createUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import { changePetStatus, setPetArchived } from './pets';
import { cancelSponsorship, sponsorPet } from './sponsorships';

let organization: Organization;
let pet: Awaited<ReturnType<typeof createPet>>;
let person: Awaited<ReturnType<typeof createUser>>;
beforeEach(async () => {
  organization = await createOrganization();
  pet = await createPet(organization);
  person = await createUser();
});

const pledge = async () => {
  signInAs(person);
  expect(await sponsorPet(pet.id, { monthlyAmount: 200 })).toMatchObject({ ok: true });
  return (await listOwnSponsorships()).data[0];
};
const statusOf = async (id: string) =>
  (await db.query.sponsorshipsTable.findFirst({ where: eq(sponsorshipsTable.id, id) }))?.status;

describe('as a person', () => {
  it('requires an active account', async () => {
    expect(await sponsorPet(pet.id, { monthlyAmount: 200 })).toMatchObject({
      code: 'unauthenticated',
    });
    signInAs(await createUser({ status: 'inactive' }));
    expect(await sponsorPet(pet.id, { monthlyAmount: 200 })).toMatchObject({ code: 'forbidden' });
  });

  it('keeps one active pledge per pet, also with two simultaneous requests', async () => {
    signInAs(person);
    const results = await Promise.all([
      sponsorPet(pet.id, { monthlyAmount: 200 }),
      sponsorPet(pet.id, { monthlyAmount: 300 }),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject({
      fieldErrors: { petId: 'already_sponsored' },
    });
    expect(await isSponsoring(pet.id)).toBe(true);
  });

  it('cancels once and can pledge again', async () => {
    const { id } = await pledge();
    expect(await cancelSponsorship(id)).toMatchObject({ ok: true });
    expect(await cancelSponsorship(id)).toMatchObject({ code: 'conflict' });
    expect(await isSponsoring(pet.id)).toBe(false);
    await pledge();
    const events = await db.query.auditEventsTable.findMany({
      where: eq(auditEventsTable.entityId, id),
      orderBy: auditEventsTable.createdAt,
    });
    expect(events.map(({ action }) => action)).toEqual([
      'sponsorship.started',
      'sponsorship.status_changed',
    ]);
  });

  it('never shows or cancels another person’s pledge', async () => {
    const { id } = await pledge();
    signInAs(await createUser({ role: 'app_admin' }));
    expect((await listOwnSponsorships()).data).toEqual([]);
    expect(await cancelSponsorship(id)).toMatchObject({ code: 'not_found' });
    expect(await statusOf(id)).toBe('active');
  });

  it('refuses a pet the public cannot see', async () => {
    const hidden = await createPet(organization, { status: 'reserved' });
    signInAs(person);
    expect(await sponsorPet(hidden.id, { monthlyAmount: 200 })).toMatchObject({
      code: 'not_found',
    });
  });

  it.each([49, 10_001, 99.5, '200', null])('rejects the amount %s', async (monthlyAmount) => {
    signInAs(person);
    expect(await sponsorPet(pet.id, { monthlyAmount })).toMatchObject({
      code: 'invalid',
      fieldErrors: { monthlyAmount: expect.any(String) },
    });
  });

  it('rejects payment data and any other field', async () => {
    signInAs(person);
    expect(await sponsorPet(pet.id, { monthlyAmount: 200, card: '4242' })).toMatchObject({
      code: 'invalid',
    });
  });
});

describe('as an organization', () => {
  it('shows only its own pledges, and only from reviewer up', async () => {
    const { id } = await pledge();
    await expect(listOrganizationSponsorships(organization.slug)).rejects.toMatchObject({
      code: 'not_found',
    });
    signInAs((await addMember(organization, 'member')).user);
    await expect(summarizeSponsorships(organization.slug)).rejects.toMatchObject({
      code: 'forbidden',
    });

    signInAs((await addMember(organization, 'reviewer')).user);
    expect((await listOrganizationSponsorships(organization.slug)).data).toMatchObject([{ id }]);
    expect(await summarizeSponsorships(organization.slug)).toEqual({ count: 1, monthlyTotal: 200 });

    const other = await createOrganization();
    signInAs((await addMember(other, 'org_admin')).user);
    expect((await listOrganizationSponsorships(other.slug)).data).toEqual([]);
    expect(await summarizeSponsorships(other.slug)).toEqual({ count: 0, monthlyTotal: 0 });
  });

  it('ends the pledges of a pet that no longer needs support', async () => {
    const admin = (await addMember(organization, 'org_admin')).user;
    for (const leave of [
      () => changePetStatus(organization.slug, pet.id, 'adopted'),
      () => changePetStatus(organization.slug, pet.id, 'deceased'),
      () => setPetArchived(organization.slug, pet.id, true),
    ]) {
      pet = await createPet(organization);
      signInAs(person);
      await sponsorPet(pet.id, { monthlyAmount: 200 });
      const [created] = await db.query.sponsorshipsTable.findMany({
        where: eq(sponsorshipsTable.petId, pet.id),
      });
      signInAs(admin);
      expect(await leave()).toMatchObject({ ok: true });
      expect(await statusOf(created.id)).toBe('ended');
    }
  });

  it('keeps the pledges while a pet is reserved', async () => {
    const { id } = await pledge();
    signInAs((await addMember(organization, 'reviewer')).user);
    await changePetStatus(organization.slug, pet.id, 'reserved');
    expect(await statusOf(id)).toBe('active');
  });
});
