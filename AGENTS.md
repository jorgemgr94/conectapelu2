# ConectaPelu2 agent guidance

## Start here

- Read [README.md](README.md) for setup and the product overview.
- Read [CONTRIBUTING.md](CONTRIBUTING.md) before changing code or preparing a pull request.
- Treat `package.json` scripts, `.env.example`, and `src/db/schema/` as the current executable sources of truth.
- Use GitHub issues and pull requests for active work; do not add `activeContext.md` or `progress.md` files.

## Repository map

- `src/app/`: Next.js App Router pages, layouts, and server actions.
- `src/components/`: shared and area-specific UI.
- `src/db/`: Drizzle schema, migrations, seeds, and database utilities.
- `src/env/`: validated client and server environment variables.
- `src/lib/supabase/`: Supabase browser and server clients.
- `src/lib/schemas/`: input schemas shared by forms and actions.
- `src/server/`: server-only access control, action contract, and queries.
- `src/test/`: database, session, and data helpers for tests.
- `docs/`: durable, shared documentation only.
- `.github/`: CI, issue forms, ownership, and pull request conventions.

## Architecture constraints

- Keep the application a Next.js monolith until a demonstrated deployment boundary requires otherwise.
- Use Drizzle for application CRUD.
- Use Supabase for Auth, Storage, and selected Realtime features.
- Treat every exported server action as a public server entry point.
- Authenticate, authorize, and validate input at the server boundary: wrap actions in `runAction`,
  call an access check from `src/server/access.ts` first, then `parseInput` with a strict schema.
- Constrain tenant-owned queries by organization in SQL.
- Prefer Server Components; use Client Components only for browser-side interaction.
- Infer persisted types from Drizzle and use narrow runtime schemas for mutation inputs.
- Prefer status or archive behavior for business records unless the domain explicitly permits deletion.

## Development workflow

Use Node 24 and the package-manager version declared in `package.json`:

```bash
nvm use
corepack enable
corepack install
pnpm install --frozen-lockfile
```

Run the checks relevant to the change:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm db:check
pnpm build
```

Run `pnpm db:migrate` against a disposable database when a migration changes. Never reset a shared database, and reserve `pnpm db:push` for local experimentation.

## Code and documentation

- Internationalize user-facing UI copy instead of hardcoding it in components or actions.
- Support only `es-MX` and `en-US` for now, with `es-MX` as the preferred and default locale.
- Follow Biome formatting and lint rules instead of hand-formatting around them.
- Keep secrets, tokens, service keys, private user data, and production database content out of the repository and logs.
- Document the architecture that exists, not a speculative future abstraction.
- Update implementation-specific documentation in the same PR as the behavior it describes.
- Remove documentation that describes components or flows that no longer exist.

## Screens

- Before adding or changing a page, list, form or message a person sees, follow
  [.agents/skills/screen-states/SKILL.md](.agents/skills/screen-states/SKILL.md).
- When changing an existing screen, keep the layout people already know: how it presents its records
  (cards, rows, columns), the facts shown for each one and its actions. This also applies to changes of
  style, data or code.
- Remove only what is false or does nothing, and say so. Another presentation is a design decision, and a
  general direction such as "higher information density" does not settle it. Unless the task asks for
  that presentation, leave the screen as it is and propose the alternative with images in the pull request.
- Before writing, list the presentation, facts and actions of each screen. Compare the result with that
  list and include every difference in the pull request.

## Pull requests

- Use Conventional Commits for commits and PR titles.
- Keep each PR focused on one independently reviewable outcome.
- Do not mix templates, workflows, environment changes, mechanical formatting, refactors, and product behavior when they can be reviewed separately.
- Include tests and documentation required to explain and validate the changed behavior.
- Record actual automated and manual validation in the PR description.
