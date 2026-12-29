/**
 * Organizations seed module.
 * Seeds organization data for the application.
 */

import { eq } from 'drizzle-orm';

import { db, generateSlug, getRandomElement, nowISO, type SeedResult, schema } from './config';
import { getAdminUserId } from './users';

// =============================================================================
// Seed data
// =============================================================================

const ORGANIZATION_NAMES = [
  'Refugio Esperanza',
  'Huellas del Sur',
  'Amigos de los Peludos',
  'Santuario Animal',
  'Vida Animal',
  'Patitas Felices',
  'Hogar para Todos',
  'Rescate Canino',
  'Gatos de la Calle',
  'Protectora San Francisco',
];

const CITIES = ['Guadalajara', 'Monterrey', 'Puebla', 'Mérida', 'Tijuana', 'Toluca'];

// =============================================================================
// Seed function
// =============================================================================

/**
 * Seed organizations into the database.
 * Idempotent: skips organizations that already exist (by slug).
 *
 * @returns Object containing array of organization IDs and count of orgs seeded
 */
export async function seedOrganizations(): Promise<SeedResult> {
  console.log('\n📦 Seeding organizations...');

  const adminId = await getAdminUserId();
  const orgIds: string[] = [];
  let created = 0;
  let skipped = 0;

  for (const orgName of ORGANIZATION_NAMES) {
    const slug = generateSlug(orgName);

    // Check if organization already exists
    const existing = await db
      .select({ id: schema.organizationsTable.id })
      .from(schema.organizationsTable)
      .where(eq(schema.organizationsTable.slug, slug))
      .limit(1);

    if (existing.length > 0) {
      orgIds.push(existing[0].id);
      skipped++;
      continue;
    }

    // Create new organization
    const id = crypto.randomUUID();
    await db.insert(schema.organizationsTable).values({
      id,
      name: orgName,
      slug,
      description: `Una organización dedicada a cuidar animales en ${getRandomElement(CITIES)}.`,
      status: 'active',
      createdBy: adminId,
      updatedBy: adminId,
      createdAt: nowISO(),
      updatedAt: nowISO(),
    });

    orgIds.push(id);
    created++;
  }

  await seedMembers(orgIds[0], adminId);

  console.log(`✅ Organizations: ${created} created, ${skipped} already existed`);

  return { ids: orgIds, count: created };
}

/** Gives the first organization one person per role, so every permission can be tried locally. */
async function seedMembers(organizationId: string, adminId: string) {
  const roles = [
    ['org-admin@example.test', 'org_admin'],
    ['reviewer@example.test', 'reviewer'],
    ['member@example.test', 'member'],
  ] as const;

  for (const [email, role] of roles) {
    const user = await db.query.usersTable.findFirst({ where: eq(schema.usersTable.email, email) });
    if (!user) continue;
    await db
      .insert(schema.organizationMembersTable)
      .values({
        id: crypto.randomUUID(),
        organizationId,
        userId: user.id,
        role,
        createdBy: adminId,
        updatedBy: adminId,
      })
      .onConflictDoNothing();
  }
}
