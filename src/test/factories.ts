import { randomUUID } from 'node:crypto';
import { db } from '@/db';
import { organizationMembersTable, organizationsTable, petsTable, usersTable } from '@/db/schema';

type Overrides<T extends { $inferInsert: object }> = Partial<T['$inferInsert']>;

export async function createUser(overrides: Overrides<typeof usersTable> = {}) {
  const id = overrides.id ?? randomUUID();
  const [user] = await db
    .insert(usersTable)
    .values({
      id,
      email: `${id}@example.test`,
      firstName: 'Test',
      lastName: 'Person',
      ...overrides,
    })
    .returning();
  return user;
}

export async function createOrganization(overrides: Overrides<typeof organizationsTable> = {}) {
  const id = overrides.id ?? randomUUID();
  const createdBy = overrides.createdBy ?? (await createUser()).id;
  const [organization] = await db
    .insert(organizationsTable)
    .values({
      id,
      name: 'Test Rescue',
      slug: `rescue-${id}`,
      status: 'active',
      createdBy,
      updatedBy: createdBy,
      ...overrides,
    })
    .returning();
  return organization;
}

export async function addMember(
  organization: { id: string },
  role: (typeof organizationMembersTable.$inferInsert)['role'] = 'member',
  user?: { id: string },
) {
  const member = user ?? (await createUser());
  const [membership] = await db
    .insert(organizationMembersTable)
    .values({
      id: randomUUID(),
      organizationId: organization.id,
      userId: member.id,
      role,
      createdBy: member.id,
      updatedBy: member.id,
    })
    .returning();
  return { user: member, membership };
}

export async function createPet(
  organization: { id: string },
  overrides: Overrides<typeof petsTable> = {},
) {
  const [pet] = await db
    .insert(petsTable)
    .values({
      id: randomUUID(),
      organizationId: organization.id,
      name: 'Luna',
      species: 'dog',
      sex: 'female',
      size: 'medium',
      status: 'active',
      ...overrides,
    })
    .returning();
  return pet;
}
