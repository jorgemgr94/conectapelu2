import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import type { TestProject } from 'vitest/node';
import { localDatabaseUrl, withAdminConnection } from './database';

declare module 'vitest' {
  export interface ProvidedContext {
    templateDatabase: string;
  }
}

/** Builds one migrated database per run. Test files clone it instead of migrating again. */
export default async function setup(project: TestProject) {
  const template = `test_template_${process.pid}`;
  await withAdminConnection((sql) => sql.unsafe(`create database ${template} template template0`));

  const client = postgres(localDatabaseUrl(template), { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: 'src/db/migrations' });
  } finally {
    await client.end();
  }
  project.provide('templateDatabase', template);

  return () =>
    withAdminConnection((sql) => sql.unsafe(`drop database if exists ${template} with (force)`));
}
