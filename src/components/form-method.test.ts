import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const forms = globSync('src/**/*.tsx').flatMap((file) =>
  [...readFileSync(file, 'utf8').matchAll(/<form\b[\s\S]*?className/g)]
    .map(([tag]) => tag)
    .filter((tag) => tag.includes('onSubmit'))
    .map((tag) => ({ file, tag })),
);

// The browser submits a form by itself when it is used before the page is interactive. Its default
// method writes every field in the address, which ends up in histories and logs.
describe('forms handled in the browser', () => {
  it('are found', () => {
    expect(forms.length).toBeGreaterThanOrEqual(10);
  });

  it.each(forms)('$file never sends its fields in the address', ({ tag }) => {
    expect(tag).toContain('method="post"');
  });
});
