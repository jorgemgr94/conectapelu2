import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, inject, vi } from 'vitest';
import { localDatabaseUrl, withAdminConnection } from './database';
import { getTestSession, signOut } from './session';

const database = `test_${randomUUID().replaceAll('-', '')}`;
await withAdminConnection((sql) =>
  sql.unsafe(`create database ${database} template ${inject('templateDatabase')}`),
);
// Must happen before a test imports `@/db`, which connects on first use.
process.env.DATABASE_URL = localDatabaseUrl(database);

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => getTestSession() } }),
}));

beforeEach(() => signOut());

afterAll(async () => {
  const { db } = await import('@/db');
  await db.$client.end();
  process.env.DATABASE_URL = localDatabaseUrl('postgres');
  await withAdminConnection((sql) =>
    sql.unsafe(`drop database if exists ${database} with (force)`),
  );
});
