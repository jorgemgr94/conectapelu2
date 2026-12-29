import { sql } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { db } from '@/db';

it('keeps row level security active on every application table', async () => {
  const tables = await db.execute<{ name: string; secured: boolean }>(sql`
    select c.relname as name, c.relrowsecurity as secured
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
  `);

  expect(tables.length).toBeGreaterThan(0);
  expect(tables.filter((table) => !table.secured)).toEqual([]);
});
