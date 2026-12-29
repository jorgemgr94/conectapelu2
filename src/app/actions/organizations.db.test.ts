import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { db } from '@/db';
import { organizationsTable } from '@/db/schema';
import { createUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import { createOrganization } from './organizations';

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
