import { describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { addMember, createOrganization, createUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import { getLoginRedirectPath } from './auth';

describe('getLoginRedirectPath', () => {
  it('returns to the login without a usable account', async () => {
    expect(await getLoginRedirectPath()).toBe('/login');

    signInAs({ id: 'unknown' });
    expect(await getLoginRedirectPath()).toBe('/login?error=user_not_found');

    signInAs(await createUser({ role: 'app_admin', status: 'inactive' }));
    expect(await getLoginRedirectPath()).toBe('/login?error=inactive');
  });

  it('chooses the area of each role', async () => {
    signInAs(await createUser({ role: 'app_admin' }));
    expect(await getLoginRedirectPath()).toBe('/admin/dashboard');

    signInAs(await createUser());
    expect(await getLoginRedirectPath()).toBe('/user');

    const organization = await createOrganization();
    const { user } = await addMember(organization, 'member');
    signInAs(user);
    expect(await getLoginRedirectPath()).toBe(`/org/${organization.slug}/dashboard`);
  });

  it('ignores memberships of a suspended organization', async () => {
    const { user } = await addMember(await createOrganization({ status: 'suspended' }), 'member');
    signInAs(user);
    expect(await getLoginRedirectPath()).toBe('/user');
  });

  it('falls back to a public page and logs no personal data when the lookup fails', async () => {
    const user = await createUser();
    signInAs(user);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const query = vi.spyOn(db, 'select').mockImplementation(() => {
      throw new Error(`failed for ${user.id}`);
    });

    expect(await getLoginRedirectPath()).toBe('/');
    expect(JSON.stringify(log.mock.calls)).not.toContain(user.id);

    query.mockRestore();
    log.mockRestore();
  });
});
