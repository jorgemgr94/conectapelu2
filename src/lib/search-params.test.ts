import { expect, it } from 'vitest';
import { oneOf, pageParam, textParam } from './search-params';

it('accepts only known options', () => {
  expect(oneOf('active', ['active', 'inactive'])).toBe('active');
  expect(oneOf('foo', ['active'])).toBeUndefined();
  expect(oneOf(['active'], ['active'])).toBeUndefined();
});

it('trims and limits text', () => {
  expect(textParam('  luna ')).toBe('luna');
  expect(textParam(' ')).toBeUndefined();
  expect(textParam('a'.repeat(500))).toHaveLength(100);
  expect(textParam(['a', 'b'])).toBeUndefined();
});

it.each([
  ['3', 3],
  ['0', 1],
  ['-2', 1],
  ['1.5', 1],
  ['1e9', 1],
  ['abc', 1],
  [undefined, 1],
])('reads page %s as %i', (value, page) => {
  expect(pageParam(value)).toBe(page);
});
