import { eq } from 'drizzle-orm';
import { beforeEach, expect, it } from 'vitest';
import { db } from '@/db';
import { notificationsTable, type Organization, usersTable } from '@/db/schema';
import { summarizeAccount } from '@/server/queries/account';
import { countUnreadNotifications, listNotifications } from '@/server/queries/notifications';
import { addMember, createOrganization, createPet, createUser } from '@/test/factories';
import { signInAs, signOut } from '@/test/session';
import {
  reviewAdoptionRequest,
  submitAdoptionRequest,
  withdrawAdoptionRequest,
} from './adoption-requests';
import { setFavorite } from './favorites';
import { markNotificationsRead } from './notifications';

const input = {
  phone: '5512345678',
  home: 'house',
  hasOtherPets: false,
  message: 'Tenemos tiempo y espacio.',
};
let organization: Organization;
let pet: Awaited<ReturnType<typeof createPet>>;
let person: Awaited<ReturnType<typeof createUser>>;
let reviewer: { id: string };
beforeEach(async () => {
  organization = await createOrganization();
  pet = await createPet(organization);
  person = await createUser();
  reviewer = (await addMember(organization, 'reviewer')).user;
});

const submit = async () => {
  signInAs(person);
  const result = await submitAdoptionRequest(pet.id, input);
  if (!result.ok) throw new Error(result.code);
  return result.data.id;
};
const noticesOf = async (user: { id: string }) => {
  signInAs(user);
  return (await listNotifications()).data.map(({ status }) => status);
};

it('tells active reviewers about a new request, and nobody else', async () => {
  const admin = (await addMember(organization, 'org_admin')).user;
  const member = (await addMember(organization, 'member')).user;
  const inactive = (await addMember(organization, 'reviewer')).user;
  await db.update(usersTable).set({ status: 'inactive' }).where(eq(usersTable.id, inactive.id));
  const foreign = (await addMember(await createOrganization(), 'org_admin')).user;

  const id = await submit();
  expect(await noticesOf(reviewer)).toEqual(['submitted']);
  expect((await listNotifications()).data[0].href).toBe(`/org/${organization.slug}/requests/${id}`);
  expect(await noticesOf(admin)).toEqual(['submitted']);
  for (const user of [member, person, foreign]) expect(await noticesOf(user)).toEqual([]);
  expect(await db.$count(notificationsTable, eq(notificationsTable.userId, inactive.id))).toBe(0);
});

it('tells the person about each answer, and the reviewers when it is withdrawn', async () => {
  const id = await submit();
  signInAs(reviewer);
  await reviewAdoptionRequest(organization.slug, id, 'approved');
  expect(await noticesOf(person)).toEqual(['approved']);
  expect((await listNotifications()).data[0].href).toBe('/user/requests');
  await withdrawAdoptionRequest(id);
  expect(await noticesOf(reviewer)).toEqual(['withdrawn', 'submitted']);
});

it('sends nothing when the change is refused', async () => {
  const id = await submit();
  signInAs(reviewer);
  await reviewAdoptionRequest(organization.slug, id, 'completed');
  expect(await noticesOf(person)).toEqual([]);
});

it('marks as read only the own notices that were on screen', async () => {
  const other = (await addMember(organization, 'reviewer')).user;
  const id = await submit();
  signInAs(reviewer);
  const [seen] = (await listNotifications()).data;
  signInAs(person);
  await withdrawAdoptionRequest(id);

  expect(await markNotificationsRead(seen.id)).toMatchObject({ ok: true });
  signInAs(reviewer);
  expect(await countUnreadNotifications()).toBe(2);
  await markNotificationsRead(seen.id);
  expect(await countUnreadNotifications()).toBe(1);
  signInAs(other);
  expect(await countUnreadNotifications()).toBe(2);
  signOut();
  expect(await markNotificationsRead(seen.id)).toMatchObject({ code: 'unauthenticated' });
});

it('summarizes only the own account', async () => {
  await submit();
  await setFavorite(pet.id, true);
  expect(await summarizeAccount()).toEqual({ favorites: 1, openRequests: 1, sponsorships: 0 });
  signInAs(await createUser());
  expect(await summarizeAccount()).toEqual({ favorites: 0, openRequests: 0, sponsorships: 0 });
});
