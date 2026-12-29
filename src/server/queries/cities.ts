import 'server-only';

import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { citiesTable } from '@/db/schema';

/** Public reference data, so it needs no access check. */
export async function listCities() {
  return db
    .select({ id: citiesTable.id, name: citiesTable.name, state: citiesTable.state })
    .from(citiesTable)
    .orderBy(asc(citiesTable.name), asc(citiesTable.id));
}
