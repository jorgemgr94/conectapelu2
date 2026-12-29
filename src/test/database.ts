import postgres from 'postgres';

const LOCAL_HOSTS = ['127.0.0.1', 'localhost'];

/** Tests create and drop databases, so they refuse to run against anything that is not local. */
export function localDatabaseUrl(database?: string): string {
  const value = process.env.DATABASE_URL;
  if (!value) throw new Error('DATABASE_URL is required to run database tests');

  const url = new URL(value);
  if (!LOCAL_HOSTS.includes(url.hostname)) {
    throw new Error('Database tests only run against a local PostgreSQL server');
  }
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
