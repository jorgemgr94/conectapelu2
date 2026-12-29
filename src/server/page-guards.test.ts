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
  expect(readFileSync(file, 'utf8')).toContain(guard);
});
