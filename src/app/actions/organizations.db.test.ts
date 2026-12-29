import { eq, sql } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { auditEventsTable, organizationsTable } from '@/db/schema';
import {
  countOrganizationsByStatus,
  getOrganization,
  listOrganizations,
} from '@/server/queries/organizations';
import {
  addMember,
  createPet,
  createOrganization as createTestOrganization,
  createUser,
} from '@/test/factories';
import { signInAs } from '@/test/session';
import { createOrganization, setOrganizationStatus, updateOrganization } from './organizations';

const find = (id: string) =>
  db.query.organizationsTable.findFirst({ where: eq(organizationsTable.id, id) });
const input = { name: 'Huellas', slug: 'huellas', description: '', logo: '' };
const count = () => db.$count(organizationsTable);

describe('createOrganization', () => {
  it('writes nothing without a session or without the administrator role', async () => {
    expect(await createOrganization(input)).toEqual({ ok: false, code: 'unauthenticated' });

    signInAs(await createUser());
    expect(await createOrganization(input)).toEqual({ ok: false, code: 'forbidden' });
    expect(await count()).toBe(0);
  });

  it('checks permission before validating', async () => {
    expect(await createOrganization({})).toEqual({ ok: false, code: 'unauthenticated' });
  });

  it('reports invalid fields and rejects unknown ones', async () => {
    signInAs(await createUser({ role: 'app_admin' }));

    expect(await createOrganization({ ...input, name: ' ', slug: 'No válido' })).toEqual({
      ok: false,
      code: 'invalid',
      fieldErrors: { name: 'required', slug: 'invalid_slug' },
    });
    expect(await createOrganization({ ...input, logo: 'javascript:alert(1)' })).toMatchObject({
      fieldErrors: { logo: 'invalid_url' },
    });
    expect(await createOrganization({ ...input, status: 'active' })).toMatchObject({
      ok: false,
      code: 'invalid',
    });
    expect(await count()).toBe(0);
  });

  it('records the author, starts as pending and reports a repeated slug', async () => {
    const admin = await createUser({ role: 'app_admin' });
    signInAs(admin);

    expect(await createOrganization(input)).toMatchObject({ ok: true });
    expect(await createOrganization(input)).toEqual({
      ok: false,
      code: 'conflict',
      fieldErrors: { slug: 'taken' },
    });

    const saved = await db.query.organizationsTable.findFirst({
      where: eq(organizationsTable.slug, input.slug),
    });
    expect(saved).toMatchObject({ createdBy: admin.id, status: 'pending', description: null });
  });
});

describe('access', () => {
  it('refuses reads and changes to everyone except the platform administrator', async () => {
    const organization = await createTestOrganization();
    const { user: orgAdmin } = await addMember(organization, 'org_admin');

    for (const [user, code] of [
      [null, 'unauthenticated'],
      [orgAdmin, 'forbidden'],
    ] as const) {
      if (user) signInAs(user);
      expect(await updateOrganization(organization.id, 1, input)).toEqual({ ok: false, code });
      expect(await setOrganizationStatus(organization.id, 'suspended')).toEqual({
        ok: false,
        code,
      });
      await expect(listOrganizations()).rejects.toMatchObject({ code });
      await expect(countOrganizationsByStatus()).rejects.toMatchObject({ code });
      await expect(getOrganization(organization.id)).rejects.toMatchObject({ code });
    }
    expect(await find(organization.id)).toEqual(organization);
  });
});

describe('as a platform administrator', () => {
  it('edits the organization and reports a slug in use', async () => {
    const admin = await createUser({ role: 'app_admin' });
    signInAs(admin);
    const taken = await createTestOrganization();
    const organization = await createTestOrganization({ status: 'suspended' });

    expect(
      await updateOrganization(organization.id, 1, { ...input, slug: `edit-${organization.id}` }),
    ).toMatchObject({ ok: true });
    expect(await find(organization.id)).toMatchObject({
      name: 'Huellas',
      status: 'suspended',
      updatedBy: admin.id,
    });
    expect(
      await updateOrganization(organization.id, 2, { ...input, slug: taken.slug }),
    ).toMatchObject({ code: 'conflict', fieldErrors: { slug: 'taken' } });
    expect(await updateOrganization('missing', 1, { ...input, slug: 'missing' })).toMatchObject({
      code: 'not_found',
    });
  });

  it('reports an edit over an old version instead of overwriting it', async () => {
    signInAs(await createUser({ role: 'app_admin' }));
    const { id, slug } = await createTestOrganization();

    const results = await Promise.all(
      ['Primera', 'Segunda'].map((name) => updateOrganization(id, 1, { ...input, slug, name })),
    );
    expect(results.map((result) => (result.ok ? 'saved' : result.code)).sort()).toEqual([
      'conflict',
      'saved',
    ]);
    expect(await find(id)).toMatchObject({ version: 2 });
  });

  it('records who changed the status, once per real change', async () => {
    const admin = await createUser({ role: 'app_admin' });
    signInAs(admin);
    const { id } = await createTestOrganization();
    await setOrganizationStatus(id, 'suspended');
    await setOrganizationStatus(id, 'suspended');

    const events = await db.query.auditEventsTable.findMany({
      where: eq(auditEventsTable.entityId, id),
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      actorId: admin.id,
      action: 'organization.status_changed',
      organizationId: id,
      change: { from: 'active', to: 'suspended' },
    });
  });

  it('does not change the status when the audit record cannot be saved', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    signInAs(await createUser({ role: 'app_admin' }));
    const { id } = await createTestOrganization();
    await db.execute(sql`alter table audit_events rename to audit_events_off`);
    try {
      expect(await setOrganizationStatus(id, 'suspended')).toEqual({
        ok: false,
        code: 'unexpected',
      });
    } finally {
      await db.execute(sql`alter table audit_events_off rename to audit_events`);
    }
    expect(await find(id)).toMatchObject({ status: 'active', version: 1 });
    log.mockRestore();
  });

  it('suspends and reactivates without deleting', async () => {
    signInAs(await createUser({ role: 'app_admin' }));
    const { id } = await createTestOrganization();

    await setOrganizationStatus(id, 'suspended');
    expect(await find(id)).toMatchObject({ status: 'suspended' });
    await setOrganizationStatus(id, 'active');
    expect(await find(id)).toMatchObject({ status: 'active' });
    expect(await setOrganizationStatus(id, 'pending')).toMatchObject({ code: 'invalid' });
    expect(await setOrganizationStatus('missing', 'active')).toMatchObject({ code: 'not_found' });
  });

  it('sorts, shows real totals and keeps a page beyond the end useful', async () => {
    signInAs(await createUser({ role: 'app_admin' }));
    const tag = crypto.randomUUID();
    const first = await createTestOrganization({ name: `B ${tag}`, createdAt: '2020-01-01' });
    await createTestOrganization({ name: `A ${tag}`, createdAt: '2021-01-01' });
    await addMember(first, 'member');
    await createPet(first);
    await createPet(first, { archivedAt: new Date().toISOString() });

    const names = async (sort?: 'newest' | 'oldest' | 'name') =>
      (await listOrganizations({ filters: { search: tag, sort } })).data.map((o) => o.name[0]);
    expect(await names()).toEqual(['A', 'B']);
    expect(await names('oldest')).toEqual(['B', 'A']);
    expect(await names('name')).toEqual(['A', 'B']);
    expect(await getOrganization(first.id)).toMatchObject({ members: 1, pets: 1 });

    const beyond = await listOrganizations({ page: 50, limit: 1, filters: { search: tag } });
    expect(beyond.pagination.page).toBe(2);
    expect(beyond.data).toHaveLength(1);
  });

  it('filters and counts in the database', async () => {
    signInAs(await createUser({ role: 'app_admin' }));
    const name = crypto.randomUUID();
    await createTestOrganization({ name });
    await createTestOrganization({ name, status: 'suspended' });

    const page = await listOrganizations({ limit: 1, filters: { search: name } });
    expect(page.data).toHaveLength(1);
    expect(page.pagination.total).toBe(2);
    expect(
      (await listOrganizations({ filters: { search: name, status: 'suspended' } })).pagination
        .total,
    ).toBe(1);
    expect(await countOrganizationsByStatus({ search: name })).toEqual({
      all: 2,
      pending: 0,
      active: 1,
      suspended: 1,
    });
  });
});
