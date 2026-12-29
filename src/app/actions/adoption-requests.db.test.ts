import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db';
import { adoptionRequestsTable, auditEventsTable, petsTable } from '@/db/schema';
import { hasOpenRequest, listOwnRequests } from '@/server/queries/adoption-requests';
import { createAdoptionRequest, createOrganization, createPet, createUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import { submitAdoptionRequest, withdrawAdoptionRequest } from './adoption-requests';

const input = {
  phone: '+52 55 1234 5678',
  home: 'house',
  hasOtherPets: false,
  message: 'Tenemos tiempo y espacio para cuidarla.',
};
const forPet = (petId: string) =>
  db.query.adoptionRequestsTable.findMany({ where: eq(adoptionRequestsTable.petId, petId) });
const statusOf = async (id: string) =>
  (await db.query.adoptionRequestsTable.findFirst({ where: eq(adoptionRequestsTable.id, id) }))
    ?.status;

let pet: Awaited<ReturnType<typeof createPet>>;
let person: Awaited<ReturnType<typeof createUser>>;
beforeEach(async () => {
  pet = await createPet(await createOrganization());
  person = await createUser();
});

describe('submitting', () => {
  it('requires an active account', async () => {
    expect(await submitAdoptionRequest(pet.id, input)).toMatchObject({ code: 'unauthenticated' });
    signInAs(await createUser({ status: 'inactive' }));
    expect(await submitAdoptionRequest(pet.id, input)).toMatchObject({ code: 'forbidden' });
    expect(await forPet(pet.id)).toEqual([]);
  });

  it('saves the request for the signed-in person and the organization of the pet', async () => {
    signInAs(person);
    const result = await submitAdoptionRequest(pet.id, input);
    expect(result).toMatchObject({ ok: true });
    expect(await forPet(pet.id)).toMatchObject([
      { userId: person.id, organizationId: pet.organizationId, status: 'submitted', ...input },
    ]);
    expect(await hasOpenRequest(pet.id)).toBe(true);
  });

  it('accepts only one of two simultaneous requests', async () => {
    signInAs(person);
    const results = await Promise.all([
      submitAdoptionRequest(pet.id, input),
      submitAdoptionRequest(pet.id, input),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject({
      code: 'conflict',
      fieldErrors: { petId: 'already_requested' },
    });
    expect(await forPet(pet.id)).toHaveLength(1);
  });

  it('lets several people ask for the same pet', async () => {
    for (const user of [person, await createUser()]) {
      signInAs(user);
      expect(await submitAdoptionRequest(pet.id, input)).toMatchObject({ ok: true });
    }
  });

  it('refuses a pet the public cannot see', async () => {
    const suspended = await createOrganization({ status: 'suspended' });
    const hidden = [
      await createPet({ id: pet.organizationId }, { status: 'reserved' }),
      await createPet({ id: pet.organizationId }, { archivedAt: new Date().toISOString() }),
      await createPet(suspended),
      { id: 'missing' },
    ];
    signInAs(person);
    for (const { id } of hidden) {
      expect(await submitAdoptionRequest(id, input)).toMatchObject({ code: 'not_found' });
    }
  });

  it.each([
    ['a phone with letters', { phone: 'llámame ya' }, 'phone'],
    ['a short message', { message: 'La quiero' }, 'message'],
    ['another home', { home: 'boat' }, 'home'],
    ['a chosen status', { status: 'approved' }, undefined],
    ['another person', { userId: 'x' }, undefined],
  ])('rejects %s', async (_case, change, field) => {
    signInAs(person);
    const result = await submitAdoptionRequest(pet.id, { ...input, ...change });
    expect(result).toMatchObject({ code: 'invalid' });
    if (field) expect(result).toHaveProperty(`fieldErrors.${field}`);
    expect(await forPet(pet.id)).toEqual([]);
  });
});

describe('own requests', () => {
  it('never shows or withdraws another person’s request', async () => {
    const request = await createAdoptionRequest(pet, person);
    signInAs(await createUser({ role: 'app_admin' }));
    expect((await listOwnRequests()).data).toEqual([]);
    expect(await hasOpenRequest(pet.id)).toBe(false);
    expect(await withdrawAdoptionRequest(request.id)).toMatchObject({ code: 'not_found' });
    expect(await statusOf(request.id)).toBe('submitted');
  });

  it('withdraws once, and allows asking again', async () => {
    const request = await createAdoptionRequest(pet, person);
    signInAs(person);
    expect(await withdrawAdoptionRequest(request.id)).toMatchObject({ ok: true });
    expect(await withdrawAdoptionRequest(request.id)).toMatchObject({ code: 'conflict' });
    expect(await submitAdoptionRequest(pet.id, input)).toMatchObject({ ok: true });
    expect((await listOwnRequests()).data.map(({ status }) => status)).toEqual([
      'submitted',
      'withdrawn',
    ]);
    const events = await db.query.auditEventsTable.findMany({
      where: eq(auditEventsTable.entityId, request.id),
    });
    expect(events).toMatchObject([
      { actorId: person.id, change: { from: 'submitted', to: 'withdrawn' } },
    ]);
  });

  it('releases the reserved pet when an approved request is withdrawn', async () => {
    const reserved = await createPet({ id: pet.organizationId }, { status: 'reserved' });
    const request = await createAdoptionRequest(reserved, person, { status: 'approved' });
    signInAs(person);
    expect(await withdrawAdoptionRequest(request.id)).toMatchObject({ ok: true });
    const after = await db.query.petsTable.findFirst({ where: eq(petsTable.id, reserved.id) });
    expect(after?.status).toBe('active');
  });
});
