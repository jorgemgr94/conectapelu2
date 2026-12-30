import { describe, expect, it } from 'vitest';
import type { OrganizationRole } from '@/lib/organization-roles';
import { addMember, createOrganization, createUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import {
  requireOrganizationPage,
  requireOrganizationRole,
  requireOrganizationRoleById,
} from './organization-access';

const roles: OrganizationRole[] = ['member', 'reviewer', 'org_admin'];

describe('organization roles', () => {
  it.each([
    ['member', ['member']],
    ['reviewer', ['member', 'reviewer']],
    ['org_admin', ['member', 'reviewer', 'org_admin']],
  ] as const)('%s has access up to its own level', async (role, allowed) => {
    const organization = await createOrganization();
    const { user } = await addMember(organization, role);
    signInAs(user);

    for (const minimum of roles) {
      const bySlug = () => requireOrganizationRole(organization.slug, minimum);
      const byId = () => requireOrganizationRoleById(organization.id, minimum);
      if ((allowed as readonly string[]).includes(minimum)) {
        await expect(bySlug()).resolves.toMatchObject({
          role,
          organization: { id: organization.id },
        });
        await expect(byId()).resolves.toMatchObject({ role });
      } else {
        await expect(bySlug()).rejects.toMatchObject({ code: 'forbidden' });
        await expect(byId()).rejects.toMatchObject({ code: 'forbidden' });
      }
    }
  });

  it('does not reveal an organization to people outside it', async () => {
    const organization = await createOrganization();
    const { user } = await addMember(await createOrganization(), 'org_admin');
    signInAs(user);
    await expect(requireOrganizationRole(organization.slug, 'member')).rejects.toMatchObject({
      code: 'not_found',
    });
    await expect(requireOrganizationRole('missing', 'member')).rejects.toMatchObject({
      code: 'not_found',
    });
  });

  it('closes a suspended organization to its members but not to the platform', async () => {
    const organization = await createOrganization({ status: 'suspended' });
    const { user } = await addMember(organization, 'org_admin');
    signInAs(user);
    await expect(requireOrganizationRole(organization.slug, 'member')).rejects.toMatchObject({
      code: 'not_found',
    });

    signInAs(await createUser({ role: 'app_admin' }));
    await expect(requireOrganizationRole(organization.slug, 'org_admin')).resolves.toMatchObject({
      role: 'org_admin',
    });
  });

  it('requires an active session', async () => {
    const organization = await createOrganization();
    await expect(requireOrganizationRole(organization.slug, 'member')).rejects.toMatchObject({
      code: 'unauthenticated',
    });
    const inactive = await createUser({ status: 'inactive' });
    await addMember(organization, 'org_admin', inactive);
    signInAs(inactive);
    await expect(requireOrganizationRole(organization.slug, 'member')).rejects.toMatchObject({
      code: 'forbidden',
    });
  });
});

describe('requireOrganizationPage', () => {
  it('hides a page from a role below its minimum', async () => {
    const organization = await createOrganization();
    signInAs((await addMember(organization, 'member')).user);
    await expect(requireOrganizationPage(organization.slug)).resolves.toMatchObject({
      role: 'member',
    });
    await expect(requireOrganizationPage(organization.slug, 'reviewer')).rejects.toMatchObject({
      digest: expect.stringContaining('404'),
    });
  });

  it('sends visitors to the login and hides the page from everyone else', async () => {
    const organization = await createOrganization();
    await expect(requireOrganizationPage(organization.slug)).rejects.toMatchObject({
      digest: expect.stringContaining('/login?redirect='),
    });
    signInAs(await createUser());
    await expect(requireOrganizationPage(organization.slug)).rejects.toMatchObject({
      digest: expect.stringContaining('404'),
    });
  });
});
