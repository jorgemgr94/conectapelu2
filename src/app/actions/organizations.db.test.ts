import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { db } from '@/db';
import { organizationsTable } from '@/db/schema';
import { createUser } from '@/test/factories';
import { signInAs } from '@/test/session';
import { createOrganization } from './organizations';

const input = { name: 'Huellas', slug: 'huellas', description: null, logo: null };

describe('createOrganization', () => {
  it('writes nothing without a session', async () => {
    await expect(createOrganization(input)).rejects.toThrow('Not authenticated');
    expect(await db.$count(organizationsTable)).toBe(0);
  });

  it('records the author and starts as pending', async () => {
    const author = await createUser({ role: 'app_admin' });
    signInAs(author);

    await createOrganization(input);

    const saved = await db.query.organizationsTable.findFirst({
      where: eq(organizationsTable.slug, input.slug),
    });
    expect(saved).toMatchObject({ createdBy: author.id, status: 'pending' });
  });
});
