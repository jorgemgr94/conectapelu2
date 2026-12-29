/**
 * Cities seed module.
 * Seeds city data for the application.
 */

import { eq } from 'drizzle-orm';

import { db, type SeedResult, schema } from './config';

// =============================================================================
// Seed data
// =============================================================================

const CITIES = [
  { name: 'Ciudad de México', state: 'Ciudad de México' },
  { name: 'Guadalajara', state: 'Jalisco' },
  { name: 'Monterrey', state: 'Nuevo León' },
  { name: 'Puebla', state: 'Puebla' },
  { name: 'Querétaro', state: 'Querétaro' },
  { name: 'Mérida', state: 'Yucatán' },
  { name: 'Tijuana', state: 'Baja California' },
  { name: 'León', state: 'Guanajuato' },
  { name: 'Oaxaca de Juárez', state: 'Oaxaca' },
  { name: 'Xalapa', state: 'Veracruz' },
  { name: 'Morelia', state: 'Michoacán' },
  { name: 'Toluca', state: 'Estado de México' },
];

// =============================================================================
// Seed function
// =============================================================================

/**
 * Seed cities into the database.
 * Idempotent: skips cities that already exist (by name).
 *
 * @returns Object containing array of city IDs and count of cities seeded
 */
export async function seedCities(): Promise<SeedResult> {
  console.log('\n📦 Seeding cities...');

  const cityIds: string[] = [];
  let created = 0;
  let skipped = 0;

  for (const city of CITIES) {
    // Check if city already exists
    const existing = await db
      .select({ id: schema.citiesTable.id })
      .from(schema.citiesTable)
      .where(eq(schema.citiesTable.name, city.name))
      .limit(1);

    if (existing.length > 0) {
      cityIds.push(existing[0].id);
      skipped++;
      continue;
    }

    // Create new city
    const id = crypto.randomUUID();
    await db.insert(schema.citiesTable).values({
      id,
      name: city.name,
      state: city.state,
    });

    cityIds.push(id);
    created++;
  }

  console.log(`✅ Cities: ${created} created, ${skipped} already existed`);

  return { ids: cityIds, count: created };
}
