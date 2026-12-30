import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { auditEventsTable, usersTable } from '@/db/schema';
import { deleteAuthAccount, provisionAuthAccount } from '@/server/auth-admin';
import { countUsers, getUser, listUsers } from '@/server/queries/users';
import { createUser as createTestUser } from '@/test/factories';
import { waitForBlockedQuery } from '@/test/locks';
import { signInAs } from '@/test/session';
import { createUser, updateUser, updateUserAvatar } from './users';

vi.mock('@/server/auth-admin', () => ({
  provisionAuthAccount: vi.fn(),
  deleteAuthAccount: vi.fn(),
  getAdminClient: () => ({ storage: { from: () => storage } }),
}));
const storage = vi.hoisted(() => ({ upload: vi.fn(), remove: vi.fn() }));
const avatarForm = (content: BlobPart = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])) => {
  const form = new FormData();
  form.set('image', new File([content], 'photo.jpg', { type: 'image/jpeg' }));
  return form;
};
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
  storage.upload.mockReset().mockResolvedValue({ error: null });
  storage.remove.mockReset().mockResolvedValue({ error: null });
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
    expect(await updateUser(target.id, 1, { role: 'app_admin' })).toEqual({ ok: false, code });
    expect(await updateUserAvatar(target.id, avatarForm())).toEqual({ ok: false, code });
    expect(createAccount).not.toHaveBeenCalled();
    expect(storage.upload).not.toHaveBeenCalled();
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
      vi.spyOn(db, 'transaction').mockImplementationOnce(() => {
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
    ['avatar', 'https://example.com/a.png'],
  ])('does not accept a change to %s', async (field, value) => {
    const target = await createTestUser();
    expect(await updateUser(target.id, 1, { [field]: value })).toMatchObject({ code: 'invalid' });
    expect(await find(target.id)).toEqual(target);
  });

  it('updates only the fields received', async () => {
    const target = await createTestUser({ phone: '555' });
    expect(await updateUser(target.id, 1, { firstName: 'Changed' })).toMatchObject({ ok: true });
    expect(await find(target.id)).toMatchObject({ firstName: 'Changed', phone: '555' });
  });

  it('cannot deactivate itself or give up its role', async () => {
    expect(await updateUser(admin.id, 1, { status: 'inactive' })).toMatchObject({
      fieldErrors: { status: 'own_account' },
    });
    expect(await updateUser(admin.id, 1, { role: 'user' })).toMatchObject({
      fieldErrors: { role: 'own_account' },
    });
    expect(await find(admin.id)).toMatchObject({ status: 'active', role: 'app_admin' });
  });

  it('reports an edit over an old version', async () => {
    const target = await createTestUser();
    await updateUser(target.id, 1, { firstName: 'First' });
    expect(await updateUser(target.id, 1, { firstName: 'Second' })).toEqual({
      ok: false,
      code: 'conflict',
    });
    expect(await find(target.id)).toMatchObject({ firstName: 'First', version: 2 });
  });

  it('refuses a change that was waiting when the administrator lost the role', async () => {
    const target = await createTestUser();
    let change: ReturnType<typeof updateUser> | undefined;
    await db.transaction(async (tx) => {
      await tx.update(usersTable).set({ role: 'user' }).where(eq(usersTable.id, admin.id));
      change = updateUser(target.id, 1, { role: 'app_admin' });
      await waitForBlockedQuery();
    });
    expect(await change).toEqual({ ok: false, code: 'forbidden' });
    expect(await find(target.id)).toEqual(target);
  });

  it('records role and status changes without personal data', async () => {
    const target = await createTestUser();
    await updateUser(target.id, 1, { firstName: 'Private', role: 'app_admin' });
    await updateUser(target.id, 2, { role: 'app_admin', status: 'inactive' });

    const events = await db.query.auditEventsTable.findMany({
      where: eq(auditEventsTable.entityId, target.id),
      orderBy: auditEventsTable.createdAt,
    });
    expect(events.map(({ actorId, action, change }) => ({ actorId, action, change }))).toEqual([
      { actorId: admin.id, action: 'user.role_changed', change: { from: 'user', to: 'app_admin' } },
      {
        actorId: admin.id,
        action: 'user.status_changed',
        change: { from: 'active', to: 'inactive' },
      },
    ]);
    expect(JSON.stringify(events)).not.toContain('Private');
  });

  it('reports a person that does not exist', async () => {
    expect(await updateUser('missing', 1, { firstName: 'A' })).toEqual({
      ok: false,
      code: 'not_found',
    });
  });

  it('stores an avatar before removing the previous one', async () => {
    const target = await createTestUser();
    expect(await updateUserAvatar(target.id, avatarForm())).toMatchObject({ ok: true });
    expect(storage.remove).not.toHaveBeenCalled();
    const first = (await find(target.id))?.avatar;
    expect(first).toContain(`/avatars/${target.id}/`);

    await updateUserAvatar(target.id, avatarForm());
    expect(storage.remove).toHaveBeenCalledWith([first?.split('/avatars/')[1]]);
    expect((await find(target.id))?.avatar).not.toBe(first);
  });

  it('keeps the current avatar when the new one fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const target = await createTestUser({ avatar: 'https://example.com/current.png' });

    expect(await updateUserAvatar(target.id, avatarForm('<svg></svg>'))).toMatchObject({
      fieldErrors: { image: 'image_type' },
    });
    expect(
      await updateUserAvatar(target.id, avatarForm(new Uint8Array(2 * 1024 * 1024 + 1))),
    ).toMatchObject({ fieldErrors: { image: 'image_too_large' } });
    expect(await updateUserAvatar(target.id, new FormData())).toMatchObject({
      fieldErrors: { image: 'required' },
    });
    storage.upload.mockResolvedValueOnce({ error: new Error('unavailable') });
    expect(await updateUserAvatar(target.id, avatarForm())).toMatchObject({ code: 'unexpected' });

    expect(storage.remove).not.toHaveBeenCalled();
    expect(await find(target.id)).toEqual(target);
    log.mockRestore();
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
