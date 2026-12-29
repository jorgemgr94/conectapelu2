import postgres from 'postgres';
import { assertLocalUrl } from '@/db/local-only';

/** Tests create and drop databases, so they only accept a local server. */
export function localDatabaseUrl(database?: string): string {
  const url = new URL(assertLocalUrl('DATABASE_URL', process.env.DATABASE_URL));
  if (database) url.pathname = `/${database}`;
  return url.href;
}

export async function withAdminConnection(run: (sql: postgres.Sql) => Promise<unknown>) {
  const sql = postgres(localDatabaseUrl(), { max: 1, onnotice: () => {} });
  try {
    await run(sql);
  } finally {
    await sql.end();
  }
}
