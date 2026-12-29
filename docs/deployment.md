# Deployment and recovery

Merging into `main` deploys the site on Vercel. Migrations are applied separately, by a person.

## Variables

| Name | Where | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Server | The site can use the transaction pooler (port 6543). Migrations and backups need the session port (5432). |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Included in the browser code at build time. Changing it needs a new build. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Safe to expose: every table has row level security and no policy. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server, secret | Creates accounts and stores images. Never prefix it with `NEXT_PUBLIC_`. |

## Supabase Auth

People can create their own account at `/signup`. In the Auth settings of the project:

- Keep email confirmation on, so nobody can register with someone else's address.
- Allow `https://your-site.example/auth/callback` as a redirect address. Confirmation and password
  links return there.
- Configure an email provider. The one included with Supabase sends very few messages per hour.

The profile is created when the person arrives with a confirmed email. `pnpm auth:check` counts the
sign-ups that are still waiting.

## Release with a database change

Use two pull requests, so the running code never needs a column that does not exist.

1. Merge the additive migration. The code already running must work with and without it.
2. From an updated `main`, back up the database and apply the migration:

   ```bash
   pg_dump -Fc -n public -n drizzle "$DATABASE_URL" > backup.dump
   pg_restore --list backup.dump | grep 'TABLE DATA public users'
   pnpm db:migrate
   ```

   Stop if the backup is empty or the second command prints nothing.
3. Merge the code that uses the change.
4. Remove what is no longer used in a later release, never in the same one.

The backup holds personal data. Keep it private and out of the repository. It does not include
Supabase Auth accounts or Storage files.

## Verify

```bash
pnpm smoke https://your-site.example
pnpm auth:check
```

`pnpm smoke` only reads public pages. Then sign in once as each kind of person. When something
fails, the error page shows a code; search for it as `digest` in the Vercel logs.

## Go back

- **Code:** promote the previous deployment in Vercel, then revert the pull request. Migrations are
  additive, so the previous code keeps working with the newer database.
- **Migration that fails:** it runs in a transaction and leaves no partial change. Fix it in a new
  pull request.
- **Migration that succeeded but is wrong:** write a new one that corrects it. Do not edit an applied
  migration or its history.

## Recover data

Restore into a new, empty project, never over the damaged one:

```bash
export DATABASE_URL=<new project, session port>
git checkout <commit that was deployed when the backup was made>
pnpm db:migrate
for table in cities users organizations organization_members pets audit_events \
  favorites adoption_requests sponsorships notifications; do
  pg_restore --exit-on-error --data-only -n public -t "$table" -d "$DATABASE_URL" backup.dump || break
done
```

The order matters: each table comes after the ones it refers to. Add new tables to the list with
their migration. Afterwards, compare the number of rows of each table with the original, and run
`pnpm auth:check`: accounts are not in the backup, so it lists every person who must be created again
in Auth.

This procedure was rehearsed on local Supabase on 2026-12-29, and the contents of the first six tables
were identical. Restoring everything with one command failed there, because the `postgres` role cannot
turn off foreign keys.
