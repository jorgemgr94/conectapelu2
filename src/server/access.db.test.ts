import { describe, expect, it } from 'vitest';
import { createUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import { requireActor, requireAppAdmin } from './access';

describe('requireAppAdmin', () => {
  it('rejects a request without a session', async () => {
    await expect(requireAppAdmin()).rejects.toMatchObject({ code: 'unauthenticated' });
  });

  it('rejects a session without a profile', async () => {
    signInAs({ id: 'unknown' });
    await expect(requireAppAdmin()).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('rejects an inactive administrator', async () => {
    signInAs(await createUser({ role: 'app_admin', status: 'inactive' }));
    await expect(requireAppAdmin()).rejects.toMatchObject({ code: 'forbidden' });
  });

  it.each(['user', 'organization_admin'] as const)('rejects the %s role', async (role) => {
    signInAs(await createUser({ role }));
    await expect(requireAppAdmin()).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('returns the active administrator', async () => {
    const admin = await createUser({ role: 'app_admin' });
    signInAs(admin);
    await expect(requireAppAdmin()).resolves.toMatchObject({ id: admin.id });
  });
});

describe('requireActor', () => {
  it('accepts any active person and rejects inactive ones', async () => {
    signInAs(await createUser());
    await expect(requireActor()).resolves.toMatchObject({ role: 'user' });

    signInAs(await createUser({ status: 'inactive' }));
    await expect(requireActor()).rejects.toMatchObject({ code: 'forbidden' });
  });
});
