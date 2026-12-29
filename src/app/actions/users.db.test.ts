import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { usersTable } from '@/db/schema';
import { deleteAuthAccount, provisionAuthAccount } from '@/server/auth-admin';
import { countUsers, getUser, listUsers } from '@/server/queries/users';
import { createUser as createTestUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import { createUser, updateUser } from './users';

vi.mock('@/server/auth-admin', () => ({
  provisionAuthAccount: vi.fn(),
  deleteAuthAccount: vi.fn(),
}));
const createAccount = vi.mocked(provisionAuthAccount);
const deleteAccount = vi.mocked(deleteAuthAccount);

const input = {
  email: 'New.Person@example.test',
  password: 'long-enough',
  firstName: 'New',
  lastName: 'Person',
  phone: '',
  address: '',
  role: 'user',
  status: 'active',
};
const find = (id: string) => db.query.usersTable.findFirst({ where: eq(usersTable.id, id) });

beforeEach(() => {
  createAccount.mockReset().mockImplementation(async () => ({
    id: crypto.randomUUID(),
    created: true,
  }));
  deleteAccount.mockReset().mockResolvedValue();
});

describe.each([
  ['no session', null, 'unauthenticated'],
  ['a regular user', { role: 'user' }, 'forbidden'],
  ['the legacy organization role', { role: 'organization_admin' }, 'forbidden'],
  ['an inactive administrator', { role: 'app_admin', status: 'inactive' }, 'forbidden'],
] as const)('with %s', (_label, account, code) => {
  beforeEach(async () => {
    if (account) signInAs(await createTestUser(account));
  });

  it('refuses every mutation without side effects', async () => {
    const target = await createTestUser();
    expect(await createUser(input)).toEqual({ ok: false, code });
    expect(await updateUser(target.id, { role: 'app_admin' })).toEqual({ ok: false, code });
    expect(createAccount).not.toHaveBeenCalled();
    expect(await find(target.id)).toEqual(target);
  });

  it('refuses every read', async () => {
    await expect(listUsers()).rejects.toMatchObject({ code });
    await expect(countUsers()).rejects.toMatchObject({ code });
    await expect(getUser('any')).rejects.toMatchObject({ code });
  });
});

describe('as an administrator', () => {
  let admin: Awaited<ReturnType<typeof createTestUser>>;
  beforeEach(async () => {
    admin = await createTestUser({ role: 'app_admin' });
    signInAs(admin);
  });

  it('creates an account with a normalized email and rejects a repeated one', async () => {
    const result = await createUser(input);
    expect(result).toMatchObject({ ok: true });
    const id = result.ok ? result.data.id : '';
    expect(await find(id)).toMatchObject({ email: 'new.person@example.test', phone: null });

    createAccount.mockClear();
    expect(await createUser(input)).toEqual({
      ok: false,
      code: 'conflict',
      fieldErrors: { email: 'taken' },
    });
    expect(createAccount).not.toHaveBeenCalled();
  });

  describe('when the profile cannot be saved', () => {
    const failInsert = () =>
      vi.spyOn(db, 'insert').mockImplementationOnce(() => {
        throw new Error('connection lost');
      });
    let log: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
      log = vi.spyOn(console, 'error').mockImplementation(() => {});
      return () => log.mockRestore();
    });

    it('removes the account it created and can be repeated', async () => {
      const email = 'retry@example.test';
      createAccount.mockResolvedValueOnce({ id: 'first-attempt', created: true });
      failInsert();
      expect(await createUser({ ...input, email })).toEqual({ ok: false, code: 'unexpected' });
      expect(deleteAccount).toHaveBeenCalledWith('first-attempt');

      expect(await createUser({ ...input, email })).toMatchObject({ ok: true });
      expect(await db.$count(usersTable, eq(usersTable.email, email))).toBe(1);
    });

    it('keeps an account that existed before', async () => {
      createAccount.mockResolvedValueOnce({ id: 'existing', created: false });
      failInsert();
      await createUser({ ...input, email: 'adopted@example.test' });
      expect(deleteAccount).not.toHaveBeenCalled();
    });

    it('reports a failed cleanup without personal data', async () => {
      deleteAccount.mockRejectedValueOnce(new Error('unavailable'));
      failInsert();
      expect(await createUser({ ...input, email: 'cleanup@example.test' })).toMatchObject({
        code: 'unexpected',
      });
      expect(JSON.stringify(log.mock.calls)).not.toContain('cleanup@example.test');
    });
  });

  it('validates before creating the account', async () => {
    expect(await createUser({ ...input, email: 'nope', password: 'short', role: 'owner' })).toEqual(
      {
        ok: false,
        code: 'invalid',
        fieldErrors: { email: 'invalid', password: 'too_short', role: 'invalid' },
      },
    );
    expect(createAccount).not.toHaveBeenCalled();
  });

  it.each([
    ['id', 'other'],
    ['email', 'other@example.test'],
    ['createdAt', '2020-01-01'],
    ['emailVerified', true],
  ])('does not accept a change to %s', async (field, value) => {
    const target = await createTestUser();
    expect(await updateUser(target.id, { [field]: value })).toMatchObject({ code: 'invalid' });
    expect(await find(target.id)).toEqual(target);
  });

  it('updates only the fields received', async () => {
    const target = await createTestUser({ phone: '555' });
    expect(await updateUser(target.id, { firstName: 'Changed' })).toMatchObject({ ok: true });
    expect(await find(target.id)).toMatchObject({ firstName: 'Changed', phone: '555' });
  });

  it('cannot deactivate itself or give up its role', async () => {
    expect(await updateUser(admin.id, { status: 'inactive' })).toMatchObject({
      fieldErrors: { status: 'own_account' },
    });
    expect(await updateUser(admin.id, { role: 'user' })).toMatchObject({
      fieldErrors: { role: 'own_account' },
    });
    expect(await find(admin.id)).toMatchObject({ status: 'active', role: 'app_admin' });
  });

  it('reports a person that does not exist', async () => {
    expect(await updateUser('missing', { firstName: 'A' })).toEqual({
      ok: false,
      code: 'not_found',
    });
  });

  it('filters, limits and counts across every page', async () => {
    const tag = crypto.randomUUID();
    for (const status of ['active', 'active', 'inactive'] as const) {
      await createTestUser({ lastName: tag, status });
    }
    const page = await listUsers({ limit: 1, filters: { search: tag.toUpperCase() } });
    expect(page.data).toHaveLength(1);
    expect(page.pagination).toMatchObject({ total: 3, totalPages: 3, hasNext: true });
    expect((await listUsers({ limit: 1000 })).pagination.limit).toBe(100);
    expect(await countUsers({ search: tag })).toMatchObject({ all: 3, active: 2, inactive: 1 });
    expect((await listUsers({ filters: { search: '%' } })).pagination.total).toBe(0);
  });
});
