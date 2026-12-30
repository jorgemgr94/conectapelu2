import { sql } from 'drizzle-orm';
import { expect, vi } from 'vitest';
import { db } from '@/db';

/**
 * Waits until a query stops at a lock held by another transaction, so a test can decide what changes
 * just before it goes on. Each test file has its own database, so no other file interferes.
 */
export const waitForBlockedQuery = () =>
  vi.waitFor(async () => {
    const blocked = await db.execute(
      sql`select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
    );
    expect(blocked).toHaveLength(1);
  });
