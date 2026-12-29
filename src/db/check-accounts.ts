/** Read-only report of sign-in accounts and profiles that do not match. Prints ids, never emails. */
import 'dotenv/config';
import postgres from 'postgres';
import { serverEnv } from '@/env/server';

const sql = postgres(serverEnv.DATABASE_URL, {
  max: 1,
  prepare: false,
  connection: { default_transaction_read_only: true },
});

async function main() {
  const withoutProfile = await sql`
    select a.id::text as id from auth.users a
    left join public.users u on u.id = a.id::text where u.id is null and a.email_confirmed_at is not null order by a.created_at`;
  const [pending] = await sql`
    select count(*)::int as count from auth.users a
    left join public.users u on u.id = a.id::text where u.id is null and a.email_confirmed_at is null`;
  const withoutAccount = await sql`
    select u.id from public.users u
    left join auth.users a on a.id::text = u.id where a.id is null order by u.created_at`;

  console.log(`Sign-in accounts without a profile: ${withoutProfile.length}`);
  for (const { id } of withoutProfile) console.log(`  ${id}`);
  // Expected: the profile is created when the person confirms the email.
  console.log(`Sign-ups waiting for confirmation: ${pending.count}`);
  console.log(`Profiles without a sign-in account: ${withoutAccount.length}`);
  for (const { id } of withoutAccount) console.log(`  ${id}`);
  if (withoutProfile.length + withoutAccount.length > 0) process.exitCode = 1;
}

main()
  .catch(() => {
    console.error('Could not read the accounts. Check DATABASE_URL.');
    process.exitCode = 2;
  })
  .finally(() => sql.end());
