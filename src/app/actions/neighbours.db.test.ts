import { randomUUID } from 'node:crypto';
import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { type Organization, type Pet, sponsorshipsTable, type User } from '@/db/schema';
import { countOrganizationMembers } from '@/server/queries/members';
import { getOrganizationPet } from '@/server/queries/organization-pets';
import {
  addMember,
  createAdoptionRequest,
  createOrganization,
  createPet,
  createUser,
} from '@/test/factories';
import { signInAs } from '@/test/session';
import { setOrganizationStatus } from './organizations';
import { changePetStatus, setPetArchived, updatePetImage } from './pets';
import { updateUser, updateUserAvatar } from './users';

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

let organization: Organization;
let pet: Pet;
let admin: User;
/** Everything that belongs to someone else, with the ids of what a test is allowed to change. */
let neighbours: (...own: string[]) => Promise<unknown>;

beforeEach(async () => {
  organization = await createOrganization();
  pet = await createPet(organization);
  admin = await createUser({ role: 'app_admin' });
  const other = await createOrganization();
  await addMember(other);
  for (const foreign of [await createPet(organization), await createPet(other)]) {
    const person = await createUser();
    await createAdoptionRequest(foreign, person);
    await db.insert(sponsorshipsTable).values({
      id: randomUUID(),
      petId: foreign.id,
      organizationId: foreign.organizationId,
      userId: person.id,
      monthlyAmount: 100,
    });
  }
  neighbours = async (...own) => {
    const tables = await Promise.all([
      db.query.petsTable.findMany({ orderBy: (row) => row.id }),
      db.query.organizationsTable.findMany({ orderBy: (row) => row.id }),
      db.query.usersTable.findMany({ orderBy: (row) => row.id }),
      db.query.adoptionRequestsTable.findMany({ orderBy: (row) => row.id }),
      db.query.sponsorshipsTable.findMany({ orderBy: (row) => row.id }),
    ]);
    return tables.map((rows) => rows.filter(({ id }) => !own.includes(id)));
  };
});

it.each<[string, () => Promise<{ ok: boolean }>]>([
  ['changing the status of a pet', () => changePetStatus(organization.slug, pet.id, 'deceased')],
  ['archiving a pet', () => setPetArchived(organization.slug, pet.id, true)],
  ['changing the photo of a pet', () => updatePetImage(organization.slug, pet.id, photo())],
])('%s leaves every other record as it was', async (_name, change) => {
  signInAs((await addMember(organization, 'org_admin')).user);
  const before = await neighbours(pet.id);
  expect(await change()).toMatchObject({ ok: true });
  expect(await neighbours(pet.id)).toEqual(before);
});

it.each<[string, (user: User) => Promise<{ ok: boolean }>]>([
  ['suspending an organization', () => setOrganizationStatus(organization.id, 'suspended')],
  ['editing a person', (user) => updateUser(user.id, user.version, { firstName: 'Nuevo' })],
  ['changing the photo of a person', (user) => updateUserAvatar(user.id, photo())],
])('%s leaves every other record as it was', async (_name, change) => {
  const user = await createUser();
  signInAs(admin);
  const before = await neighbours(organization.id, user.id);
  expect(await change(user)).toMatchObject({ ok: true });
  expect(await neighbours(organization.id, user.id)).toEqual(before);
});

it('reads one organization at a time', async () => {
  const outsider = await createUser();
  signInAs(outsider);
  await expect(getOrganizationPet(organization.slug, pet.id)).rejects.toMatchObject({
    code: 'not_found',
  });
  signInAs((await addMember(organization)).user);
  expect(await countOrganizationMembers(organization.slug)).toBe(1);
});
