import { redirect } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ActionError, isUniqueViolation, parseInput, runAction } from './action';

const schema = z.strictObject({ name: z.string().min(1) });

describe('runAction', () => {
  it('returns the data of a successful action', async () => {
    await expect(runAction(async () => 1)).resolves.toEqual({ ok: true, data: 1 });
  });

  it('keeps the code and fields of an expected failure', async () => {
    const result = await runAction(async () => {
      throw new ActionError('conflict', { slug: 'taken' });
    });
    expect(result).toEqual({ ok: false, code: 'conflict', fieldErrors: { slug: 'taken' } });
  });

  it('hides unexpected errors from the result and the log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = await runAction(async () => {
      throw new Error('duplicate key for person@example.test');
    });
    expect(result).toEqual({ ok: false, code: 'unexpected' });
    expect(JSON.stringify(log.mock.calls)).not.toContain('person@example.test');
    log.mockRestore();
  });

  it('lets Next.js redirects through', async () => {
    await expect(runAction(async () => redirect('/login'))).rejects.toThrow('NEXT_REDIRECT');
  });
});

describe('parseInput', () => {
  it('reports one code per field', () => {
    expect(() => parseInput(schema, { name: '' })).toThrow(ActionError);
    try {
      parseInput(schema, { name: '' });
    } catch (error) {
      expect((error as ActionError).fieldErrors).toEqual({ name: 'required' });
    }
  });

  it('rejects unknown fields', () => {
    expect(() => parseInput(schema, { name: 'a', role: 'app_admin' })).toThrow(ActionError);
  });
});

describe('isUniqueViolation', () => {
  it('recognizes only the named constraint', () => {
    const cause = { code: '23505', constraint_name: 'slug_unique' };
    const error = new Error('query failed', { cause });
    expect(isUniqueViolation(error, 'slug_unique')).toBe(true);
    expect(isUniqueViolation(error, 'email_unique')).toBe(false);
    expect(isUniqueViolation(new Error('other'), 'slug_unique')).toBe(false);
    expect(isUniqueViolation(null, 'slug_unique')).toBe(false);
  });
});
