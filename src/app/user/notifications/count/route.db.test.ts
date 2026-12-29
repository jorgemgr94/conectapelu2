import { eq } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { submitAdoptionRequest } from '@/app/actions/adoption-requests';
import { db } from '@/db';
import { usersTable } from '@/db/schema';
import { addMember, createOrganization, createPet, createUser } from '@/test/factories';
import { signInAs, signOut } from '@/test/session';
import { GET } from './route';

it('counts only the unread notices of whoever asks', async () => {
  const organization = await createOrganization();
  const pet = await createPet(organization);
  const reviewer = (await addMember(organization, 'reviewer')).user;
  const person = await createUser();

  signInAs(person);
  const input = {
    phone: '5512345678',
    home: 'house',
    hasOtherPets: false,
    message: 'Tenemos tiempo y espacio.',
  };
  expect((await submitAdoptionRequest(pet.id, input)).ok).toBe(true);
  expect(await (await GET()).json()).toEqual({ unread: 0 });

  signInAs(reviewer);
  const response = await GET();
  expect(await response.json()).toEqual({ unread: 1 });
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
});

it('answers nothing without an active account', async () => {
  signOut();
  expect((await GET()).status).toBe(401);

  const inactive = await createUser();
  await db.update(usersTable).set({ status: 'inactive' }).where(eq(usersTable.id, inactive.id));
  signInAs(inactive);
  const response = await GET();
  expect(response.status).toBe(401);
  expect(await response.text()).toBe('');
});
