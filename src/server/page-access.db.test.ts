import { describe, expect, it } from 'vitest';
import { createUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import { requireAdminPage, requirePageActor } from './page-access';

async function destination(run: () => Promise<unknown>) {
  try {
    await run();
    return null;
  } catch (error) {
    // Format used by Next.js: NEXT_REDIRECT;<type>;<url>;<status>;
    return (error as { digest: string }).digest.split(';')[2];
  }
}

describe('requireAdminPage', () => {
  it('sends a visitor without a session to the login', async () => {
    expect(await destination(requireAdminPage)).toBe('/login');
  });

  it('rejects a session without a profile', async () => {
    signInAs({ id: 'unknown' });
    expect(await destination(requireAdminPage)).toBe('/login?error=user_not_found');
  });

  it('rejects an inactive administrator', async () => {
    signInAs(await createUser({ role: 'app_admin', status: 'inactive' }));
    expect(await destination(requireAdminPage)).toBe('/login?error=inactive');
  });

  it.each(['user', 'organization_admin'] as const)('rejects the %s role', async (role) => {
    signInAs(await createUser({ role }));
    expect(await destination(requireAdminPage)).toBe('/login?error=not_authorized');
  });

  it('returns an active administrator', async () => {
    const admin = await createUser({ role: 'app_admin' });
    signInAs(admin);
    await expect(requireAdminPage()).resolves.toMatchObject({ id: admin.id });
  });
});

describe('requirePageActor', () => {
  it('keeps the requested page for after the login', async () => {
    expect(await destination(() => requirePageActor('/user?action=adopt&petId=1'))).toBe(
      '/login?redirect=%2Fuser%3Faction%3Dadopt%26petId%3D1',
    );
  });
});
