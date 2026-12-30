import { eq } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { db } from '@/db';
import { organizationMembersTable, organizationsTable, usersTable } from '@/db/schema';
import {
  createAdoptionRequest,
  addMember as createMember,
  createOrganization,
  createPet as createTestPet,
  createUser,
} from '@/test/factories';
import { waitForBlockedQuery } from '@/test/locks';
import { signInAs } from '@/test/session';
import { reviewAdoptionRequest } from './adoption-requests';
import { addMember, changeMemberRole, removeMember } from './members';
import { changePetStatus, createPet, setPetArchived, updatePet, updatePetImage } from './pets';

const storage = vi.hoisted(() => ({
  upload: vi.fn().mockResolvedValue({ error: null }),
  remove: vi.fn(),
}));
vi.mock('@/server/auth-admin', () => ({
  getAdminClient: () => ({ storage: { from: () => storage } }),
}));
const photo = () => {
  const form = new FormData();
  form.set('image', new File([new Uint8Array([0xff, 0xd8, 0xff])], 'a.jpg'));
  return form;
};
const petInput = {
  name: 'Canela',
  species: 'cat',
  breed: '',
  birthDate: '',
  sex: 'female',
  size: 'small',
  color: '',
  description: '',
  temperament: '',
  origin: 'rescue',
  cityId: '',
};

const setup = async () => {
  const organization = await createOrganization();
  const admin = await createMember(organization, 'org_admin');
  await createMember(organization, 'org_admin');
  const { membership: target } = await createMember(organization, 'member');
  const pet = await createTestPet(organization);
  const request = await createAdoptionRequest(pet, await createUser());
  const person = await createUser();
  signInAs(admin.user);
  return { slug: organization.slug, organization, admin, target, pet, request, person };
};
type Setup = Awaited<ReturnType<typeof setup>>;

const changes: [string, (s: Setup) => Promise<unknown>][] = [
  ['addMember', (s) => addMember(s.slug, { email: s.person.email, role: 'org_admin' })],
  ['changeMemberRole', (s) => changeMemberRole(s.slug, s.target.id, 'org_admin')],
  ['removeMember', (s) => removeMember(s.slug, s.target.id)],
  ['createPet', (s) => createPet(s.slug, petInput)],
  ['updatePet', (s) => updatePet(s.slug, s.pet.id, s.pet.version, petInput)],
  ['updatePetImage', (s) => updatePetImage(s.slug, s.pet.id, photo())],
  ['changePetStatus', (s) => changePetStatus(s.slug, s.pet.id, 'reserved')],
  ['setPetArchived', (s) => setPetArchived(s.slug, s.pet.id, true)],
  ['reviewAdoptionRequest', (s) => reviewAdoptionRequest(s.slug, s.request.id, 'approved')],
];

it.each(changes)('%s stops when the person was removed while it waited', async (_name, change) => {
  const s = await setup();
  let result: Promise<unknown> | undefined;
  await db.transaction(async (tx) => {
    // The same order as `removeMember`.
    await tx
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.id, s.organization.id))
      .for('update');
    await tx
      .delete(organizationMembersTable)
      .where(eq(organizationMembersTable.id, s.admin.membership.id));
    result = change(s);
    await waitForBlockedQuery();
  });
  expect(await result).toEqual({ ok: false, code: 'forbidden' });
});

it('stops when the person was left with a lower role while it waited', async () => {
  const s = await setup();
  let result: Promise<unknown> | undefined;
  await db.transaction(async (tx) => {
    await tx
      .update(organizationMembersTable)
      .set({ role: 'member' })
      .where(eq(organizationMembersTable.id, s.admin.membership.id));
    result = createPet(s.slug, petInput);
    await waitForBlockedQuery();
  });
  expect(await result).toEqual({ ok: false, code: 'forbidden' });
});

it('stops when the account was deactivated while it waited', async () => {
  const s = await setup();
  let result: Promise<unknown> | undefined;
  await db.transaction(async (tx) => {
    await tx
      .update(usersTable)
      .set({ status: 'inactive' })
      .where(eq(usersTable.id, s.admin.user.id));
    result = changePetStatus(s.slug, s.pet.id, 'reserved');
    await waitForBlockedQuery();
  });
  expect(await result).toEqual({ ok: false, code: 'forbidden' });
});

it('stops when a platform administrator lost that role while it waited, even as a reviewer', async () => {
  const s = await setup();
  const admin = await createUser({ role: 'app_admin' });
  await createMember(s.organization, 'reviewer', admin);
  const pet = await createTestPet(s.organization, { status: 'deceased' });
  signInAs(admin);
  let result: Promise<unknown> | undefined;
  await db.transaction(async (tx) => {
    await tx.update(usersTable).set({ role: 'user' }).where(eq(usersTable.id, admin.id));
    // Only a platform administrator can correct a death.
    result = changePetStatus(s.slug, pet.id, 'in_review');
    await waitForBlockedQuery();
  });
  expect(await result).toEqual({ ok: false, code: 'forbidden' });
});

it('stops when the organization was suspended while it waited', async () => {
  const s = await setup();
  let result: Promise<unknown> | undefined;
  await db.transaction(async (tx) => {
    await tx
      .update(organizationsTable)
      .set({ status: 'suspended' })
      .where(eq(organizationsTable.id, s.organization.id));
    result = updatePet(s.slug, s.pet.id, s.pet.version, petInput);
    await waitForBlockedQuery();
  });
  expect(await result).toEqual({ ok: false, code: 'forbidden' });
});
