# ConectaPelu2

ConectaPelu2 is a Next.js and Supabase monolith for connecting rescue organizations, pets, and
adopters. It is also a learning project for current full-stack patterns in Next.js, React,
PostgreSQL, Drizzle, and Supabase.

## Technology

- Next.js 16 and React 19
- TypeScript
- Tailwind CSS 4 and shadcn-style UI primitives
- PostgreSQL with Drizzle ORM
- Supabase Auth, Storage, and optional Realtime
- `next-intl` with Mexican Spanish and US English
- Biome, Vitest, and GitHub Actions

## Requirements

- Node.js 24 LTS
- Corepack
- A Docker-compatible runtime for local Supabase

## Setup

Use the declared Node and pnpm versions:

```bash
nvm use
corepack enable
corepack install
pnpm install --frozen-lockfile
```

With a Docker-compatible runtime running, start local Supabase, create `.env`, migrate and seed:

```bash
pnpm setup:local
```

The command is safe to repeat. It keeps an existing `.env` and stops if that file does not use
local Supabase. To use another project instead, copy `.env.example` to `.env`, replace the
placeholders and run `pnpm db:migrate`. All commands read `.env`; `.env.local` only reaches Next.js.

Start the application:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Local accounts

`pnpm db:seed` only runs against local services. Every account uses the password `LocalOnly123!`:

| Email | Access |
| --- | --- |
| `admin@example.test` | Platform administrator |
| `org-admin@example.test` | Administrator of the first organization |
| `reviewer@example.test` | Reviewer of the first organization |
| `member@example.test` | Read-only member of the first organization |
| `person@example.test`, `person-2@example.test` | People without an organization |

## Localization

User-facing copy lives in `messages/es-MX.json` and `messages/en-US.json`. Mexican Spanish is the
default locale. The language selector stores the preference in the `conectapelu2_locale` cookie,
so routes remain unchanged when users switch languages.

Add every new message to both catalogs. The test suite checks that their key structures remain
equivalent.

## Environment variables

| Variable | Visibility | Required | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | Server only | Yes | Drizzle runtime and migration connection. |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server | Yes | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server | Yes | Public Supabase client key; authorization still depends on policies. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | For user administration | Privileged Supabase Auth operations and Auth-aware seeds. |

Use a direct database URL for migrations. A deployment may use a transaction-pooler-compatible
URL for application traffic; keep the distinction explicit in deployment configuration.

### Supabase Auth configuration

Add `<app-origin>/auth/callback` to the Supabase Auth redirect allow list for every environment
(for example, `http://localhost:3000/auth/callback`). Password recovery also requires a working
email provider; configure production SMTP in Supabase before relying on it outside local
development.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Run the development server. |
| `pnpm setup:local` | Start local Supabase, then migrate and seed. |
| `pnpm build` | Create a production build. |
| `pnpm lint` | Run Biome checks. |
| `pnpm typecheck` | Run TypeScript without emitting files. |
| `pnpm test` | Run Vitest once. |
| `pnpm test:watch` | Run Vitest in watch mode. |
| `pnpm test:coverage` | Run tests with the coverage threshold. |
| `pnpm test:e2e` | Test the built app in a browser against seeded local Supabase. Run `pnpm build` first and, once, `pnpm exec playwright install chromium`. |
| `pnpm db:check` | Validate Drizzle migration history. |
| `pnpm db:generate` | Generate a migration from schema changes. |
| `pnpm db:migrate` | Apply committed migrations. |
| `pnpm db:seed` | Seed local development data. |
| `pnpm smoke <address>` | Check the public pages of a deployed site, read-only. |
| `pnpm auth:check` | Report sign-in accounts and profiles that do not match. |
| `pnpm db:studio` | Open Drizzle Studio. |

`db:push` is reserved for local experimentation. Shared environments use committed migrations.

## Account consistency

Creating a person writes to Supabase Auth and to the `users` table. If the second write fails, the
new sign-in account is removed, and repeating the operation never duplicates it. `pnpm auth:check`
is read-only and lists, by id:

- sign-in accounts without a profile: create the person again with the same email to repair them;
- profiles without a sign-in account: that person cannot sign in and needs manual review.

## Documentation

- [Contribution guide](CONTRIBUTING.md)

## Pull requests

Pull request titles follow Conventional Commits and are squash-merged. CI validates lint,
TypeScript, tests, migrations, the production build, and the browser tests with local Supabase. See [CONTRIBUTING.md](CONTRIBUTING.md)
before submitting changes.
