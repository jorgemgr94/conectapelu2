# Contributing to ConectaPelu2

This repository is a Next.js and Supabase modular monolith. Changes should preserve development
speed while keeping authorization, tenant isolation, runtime validation, and database behavior
explicit.

## Prerequisites

- Node.js 24 LTS (use `.nvmrc`)
- Corepack
- A Docker-compatible runtime for local Supabase
- GitHub CLI when publishing a pull request

Enable the package manager declared by `package.json`:

```bash
corepack enable
corepack install
pnpm install --frozen-lockfile
```

Run `pnpm setup:local` to start local Supabase and create `.env`. Never commit real credentials.

### VS Code

When the repository opens in VS Code, install the recommended workspace extensions. The shared
settings use the project's Biome dependency to format, apply safe fixes, and organize imports on
save. They also select the workspace TypeScript version and enforce the repository's two-space,
100-column, LF/newline conventions.

## Branches

Create branches from `main` and use:

```text
<type>/<ticket-or-description>
```

Examples:

- `feat/pet-medical-records`
- `fix/login-redirect-loop`
- `chore/update-dependencies`

Automated agents may prefix their branch with `agent/` while retaining a meaningful conventional
description.

## Conventional Commits

Commit messages and pull request titles use:

```text
<type>(<optional-scope>): <imperative description>
```

Allowed types are:

- `feat`: user-facing capability
- `fix`: defect correction
- `docs`: documentation only
- `style`: formatting without behavior changes
- `refactor`: internal code change without a feature or fix
- `perf`: performance improvement
- `test`: test-only changes
- `build`: build system or dependency packaging
- `ci`: continuous-integration configuration
- `chore`: maintenance
- `revert`: revert of a prior change

Common scopes are `auth`, `users`, `orgs`, `pets`, `ui`, `db`, and `api`.

Examples:

```text
feat(pets): add pet photo gallery
fix(auth): handle expired session redirect
docs: explain local Supabase setup
ci: validate migrations on pull requests
```

The repository squash-merges pull requests, so the PR title must also follow this format.

## Development rules

- UI copy lives in the `es-MX` and `en-US` catalogs, with `es-MX` as the default. Code and technical
  comments are English.
- Use Drizzle for application CRUD and Supabase for Auth, Storage, and selected Realtime features.
- Treat every exported server action as a public server entry point.
- Authenticate, authorize, and validate input inside the server boundary.
- Constrain tenant-owned queries by organization in SQL.
- Prefer server components; add client components only for interaction.
- Infer row types from Drizzle and use narrow runtime schemas for mutation commands.
- Use status/archive behavior for business records unless the domain explicitly permits deletion.
- Keep the application a monolith unless a demonstrated deployment boundary requires otherwise.

## Tests and quality checks

Tests use Vitest and follow the Arrange, Act, Assert pattern. Place them next to their source:

- `*.test.ts` covers pure logic and needs no services.
- `*.db.test.ts` runs against the local PostgreSQL server in `DATABASE_URL`. Every file gets its own
  migrated database, dropped at the end, so files run in parallel and development data is untouched.
  The suite refuses to use a server that is not local.

Use the factories in `src/test/factories.ts` and choose the signed-in person with `signInAs` from
`src/test/session.ts`. Test permissions and failures before the successful path.

Coverage measures every server entry point and rule, including files without tests. Raise the
thresholds in `vitest.config.ts` as coverage grows and never lower them to make a change pass.

Run before opening a pull request:

```bash
pnpm lint
pnpm typecheck
pnpm test:coverage
pnpm db:check
pnpm build
```

Run `pnpm db:migrate` against a disposable database when a migration changes.

## Pull requests

Keep a PR independently deployable and focused on one outcome. Complete the repository PR
template, including:

- why the change is needed;
- explicit scope and exclusions;
- commands and manual scenarios actually validated;
- authorization, data, and migration impact;
- rollout or forward-fix plan;
- screenshots for UI changes.

Do not mix unrelated formatting, architecture, dependency, and product changes. Documentation and
tests belong in the same PR as the behavior they describe.

GitHub merges a PR into `main` only when Quality gate, Browser tests and Conventional title pass.

Claude reviews each PR once, when it opens or leaves draft. After later changes, the owner can
comment `@claude review` to ask again. Its findings do not block the merge.

## Database changes

- Update Drizzle schema and commit generated migrations together.
- Use `pnpm db:push` only for local experimentation.
- Use committed migrations for shared and production environments.
- Never reset a shared database.
- Prefer additive, backward-compatible migrations when deployment may overlap application versions.

## Security

Do not include credentials, tokens, service keys, private user data, or production database
content in commits, issues, logs, screenshots, or PR descriptions. Report suspected
vulnerabilities through GitHub Security Advisories instead of a public issue.
