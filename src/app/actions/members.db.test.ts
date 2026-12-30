import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db';
import { auditEventsTable, type Organization, organizationMembersTable } from '@/db/schema';
import { listMembers } from '@/server/queries/members';
import { createOrganization, addMember as createTestMember, createUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import { addMember, changeMemberRole, removeMember } from './members';

let organization: Organization;
beforeEach(async () => {
  organization = await createOrganization();
});

const find = (id: string) =>
  db.query.organizationMembersTable.findFirst({ where: eq(organizationMembersTable.id, id) });

describe('access', () => {
  it.each(['member', 'reviewer'] as const)('refuses changes from a %s', async (role) => {
    const target = await createTestMember(organization, 'member');
    const { user } = await createTestMember(organization, role);
    signInAs(user);
    const denied = { ok: false, code: 'forbidden' };

    expect(await addMember(organization.slug, { email: 'a@example.test', role })).toEqual(denied);
    expect(await changeMemberRole(organization.slug, target.membership.id, 'org_admin')).toEqual(
      denied,
    );
    expect(await removeMember(organization.slug, target.membership.id)).toEqual(denied);
    expect(await find(target.membership.id)).toEqual(target.membership);
  });

  it('does not reach a member of another organization, even with the id', async () => {
    const other = await createOrganization();
    const foreign = await createTestMember(other, 'member');
    const { user } = await createTestMember(organization, 'org_admin');
    signInAs(user);

    const missing = { ok: false, code: 'not_found' };
    expect(await removeMember(other.slug, foreign.membership.id)).toEqual(missing);
    expect(await removeMember(organization.slug, foreign.membership.id)).toEqual(missing);
    expect(await changeMemberRole(organization.slug, foreign.membership.id, 'reviewer')).toEqual(
      missing,
    );
    await expect(listMembers(other.slug)).rejects.toMatchObject({ code: 'not_found' });
    expect(await find(foreign.membership.id)).toEqual(foreign.membership);
  });
});

it('lists only the people of the organization', async () => {
  await createTestMember(await createOrganization(), 'member');
  const { user } = await createTestMember(organization, 'member');
  signInAs(user);

  const { members, counts } = await listMembers(organization.slug);
  expect(members.map(({ userId }) => userId)).toEqual([user.id]);
  expect(counts).toMatchObject({ all: 1, member: 1 });
  // The search has several alternatives, and none may reach another organization.
  const found = await listMembers(organization.slug, { search: '@example.test' });
  expect(found.members.map(({ userId }) => userId)).toEqual([user.id]);
});

describe('as an organization administrator', () => {
  let admin: Awaited<ReturnType<typeof createTestMember>>;
  beforeEach(async () => {
    admin = await createTestMember(organization, 'org_admin');
    signInAs(admin.user);
  });

  it('adds an existing person once', async () => {
    const person = await createUser();
    const input = { email: person.email.toUpperCase(), role: 'reviewer' };

    expect(await addMember(organization.slug, input)).toMatchObject({ ok: true });
    expect(await addMember(organization.slug, input)).toMatchObject({
      code: 'conflict',
      fieldErrors: { email: 'already_member' },
    });
    const { members, counts } = await listMembers(organization.slug, { search: person.email });
    expect(members).toMatchObject([{ userId: person.id, role: 'reviewer' }]);
    expect(counts).toMatchObject({ all: 2, org_admin: 1, reviewer: 1 });
  });

  it('records every membership change once, and none that is refused', async () => {
    const person = await createUser();
    await addMember(organization.slug, { email: person.email, role: 'member' });
    const membership = await db.query.organizationMembersTable.findFirst({
      where: eq(organizationMembersTable.userId, person.id),
    });
    const id = membership?.id ?? '';
    await changeMemberRole(organization.slug, id, 'reviewer');
    await changeMemberRole(organization.slug, id, 'reviewer');
    await removeMember(organization.slug, id);
    await removeMember(organization.slug, admin.membership.id);

    const events = await db.query.auditEventsTable.findMany({
      where: eq(auditEventsTable.organizationId, organization.id),
      orderBy: auditEventsTable.createdAt,
    });
    expect(events.map(({ actorId, action, change }) => ({ actorId, action, change }))).toEqual([
      {
        actorId: admin.user.id,
        action: 'member.added',
        change: { from: null, to: 'member', userId: person.id },
      },
      {
        actorId: admin.user.id,
        action: 'member.role_changed',
        change: { from: 'member', to: 'reviewer' },
      },
      {
        actorId: admin.user.id,
        action: 'member.removed',
        change: { from: 'reviewer', to: null, userId: person.id },
      },
    ]);
  });

  it('gives the same answer for a missing and an inactive account', async () => {
    const inactive = await createUser({ status: 'inactive' });
    for (const email of [inactive.email, 'nobody@example.test']) {
      expect(await addMember(organization.slug, { email, role: 'member' })).toMatchObject({
        code: 'not_found',
        fieldErrors: { email: 'account_not_found' },
      });
    }
  });

  it('keeps the last active administrator', async () => {
    const inactive = await createUser({ status: 'inactive' });
    await createTestMember(organization, 'org_admin', inactive);
    const lastAdmin = { code: 'conflict', fieldErrors: { role: 'last_admin' } };

    expect(await removeMember(organization.slug, admin.membership.id)).toMatchObject(lastAdmin);
    expect(await changeMemberRole(organization.slug, admin.membership.id, 'member')).toMatchObject(
      lastAdmin,
    );
    expect(await find(admin.membership.id)).toMatchObject({ role: 'org_admin' });
  });

  it('changes a role and removes a member', async () => {
    const { membership } = await createTestMember(organization, 'member');
    expect(await changeMemberRole(organization.slug, membership.id, 'reviewer')).toMatchObject({
      ok: true,
    });
    expect(await find(membership.id)).toMatchObject({ role: 'reviewer', updatedBy: admin.user.id });
    expect(await changeMemberRole(organization.slug, membership.id, 'owner')).toMatchObject({
      code: 'invalid',
    });
    expect(await removeMember(organization.slug, membership.id)).toMatchObject({ ok: true });
    expect(await find(membership.id)).toBeUndefined();
  });

  it('keeps one administrator when two leave at the same time', async () => {
    const second = await createTestMember(organization, 'org_admin');
    const results = await Promise.all([
      removeMember(organization.slug, admin.membership.id),
      removeMember(organization.slug, second.membership.id),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
  });
});
