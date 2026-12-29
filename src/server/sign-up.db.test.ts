import { eq } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { getLoginRedirectPath } from '@/app/actions/auth';
import { db } from '@/db';
import { usersTable } from '@/db/schema';
import { createUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import { completeSignUp } from './sign-up';

const account = (overrides = {}) => ({
  id: crypto.randomUUID(),
  email: `${crypto.randomUUID()}@Example.test`,
  email_confirmed_at: '2026-01-01T00:00:00Z',
  user_metadata: { firstName: ' Ana ', lastName: 'Ruiz' },
  ...overrides,
});
const find = (id: string) => db.query.usersTable.findFirst({ where: eq(usersTable.id, id) });

it('creates a regular profile on the first sign-in, only once', async () => {
  const person = account();
  signInAs(person);
  expect(await getLoginRedirectPath()).toBe('/user');
  expect(await find(person.id)).toMatchObject({
    email: person.email.toLowerCase(),
    firstName: 'Ana',
    lastName: 'Ruiz',
    role: 'user',
    status: 'active',
  });
  expect(await completeSignUp()).toBe(false);
});

it('ignores a role, a status or an id chosen by the person', async () => {
  const person = account({
    user_metadata: { firstName: 'Ana', lastName: 'Ruiz', role: 'app_admin', id: 'x', version: 9 },
  });
  signInAs(person);
  await completeSignUp();
  expect(await find(person.id)).toMatchObject({ id: person.id, role: 'user', version: 1 });
});

it.each([
  ['an unconfirmed email', { email_confirmed_at: undefined }],
  ['no names', { user_metadata: {} }],
  ['names that are too long', { user_metadata: { firstName: 'a'.repeat(101), lastName: 'b' } }],
])('does not create a profile with %s', async (_case, overrides) => {
  const person = account(overrides);
  signInAs(person);
  expect(await getLoginRedirectPath()).toBe('/login?error=user_not_found');
  expect(await find(person.id)).toBeUndefined();
});

it('does not touch the profile that already uses the email', async () => {
  const existing = await createUser({ role: 'app_admin' });
  const person = account({ email: existing.email });
  signInAs(person);
  expect(await completeSignUp()).toBe(false);
  expect(await find(existing.id)).toEqual(existing);
  expect(await find(person.id)).toBeUndefined();
});

it('does not reactivate an inactive person', async () => {
  const inactive = await createUser({ status: 'inactive' });
  signInAs(account({ id: inactive.id, email: inactive.email }));
  expect(await getLoginRedirectPath()).toBe('/login?error=inactive');
  expect(await find(inactive.id)).toEqual(inactive);
});
