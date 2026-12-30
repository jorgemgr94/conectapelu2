import { globSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const pages = [
  ...globSync('src/app/admin/**/page.tsx').map((file) => [file, 'await requireAdminPage(']),
  ...globSync('src/app/user/**/page.tsx').map((file) => [file, 'await requirePageActor(']),
  ...globSync('src/app/org/**/page.tsx').map((file) => [file, 'await requireOrganizationPage(']),
];

it('finds the private pages', () => {
  expect(pages.length).toBeGreaterThan(5);
});

it.each(pages)('%s checks access itself instead of relying on its layout', (file, guard) => {
  const lines = readFileSync(file, 'utf8').split('\n');
  // The start of the line leaves out a guard that is commented out.
  expect(lines.some((line) => /^ {2}(const .+ = )?await /.test(line) && line.includes(guard))).toBe(
    true,
  );
});

it('keeps the pages that only reviewers may open', () => {
  const pagesForReviewers = globSync('src/app/org/**/page.tsx').filter((file) =>
    /^ {2}(const .+ = )?await requireOrganizationPage\(slug, 'reviewer'\)/m.test(
      readFileSync(file, 'utf8'),
    ),
  );
  expect(pagesForReviewers.map((file) => file.replace('src/app/org/[slug]/', '')).sort()).toEqual([
    'pets/[id]/edit/page.tsx',
    'pets/new/page.tsx',
    'requests/[requestId]/page.tsx',
    'requests/page.tsx',
    'sponsorships/page.tsx',
  ]);
});
