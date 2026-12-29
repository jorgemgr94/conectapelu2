import { describe, expect, it } from 'vitest';
import { assertLocalUrl } from './local-only';

describe('assertLocalUrl', () => {
  it.each([
    'postgresql://u:p@127.0.0.1:5432/app',
    'http://localhost:54321',
  ])('accepts %s', (url) => {
    expect(assertLocalUrl('URL', url)).toBe(url);
  });

  it.each([
    'postgresql://u:p@db.example.com:5432/app',
    'https://localhost.example.com',
    'postgresql://localhost:p@db.example.com/app',
  ])('rejects %s', (url) => {
    expect(() => assertLocalUrl('URL', url)).toThrow('refusing to continue');
  });

  it('rejects a missing value', () => {
    expect(() => assertLocalUrl('URL', undefined)).toThrow('URL is required');
  });
});
