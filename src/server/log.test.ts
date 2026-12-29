import { afterEach, expect, it, vi } from 'vitest';
import { hideQueryValues, logError } from './log';

afterEach(() => vi.restoreAllMocks());

it('writes the kind of failure without the message or its values', () => {
  const output = vi.spyOn(console, 'error').mockImplementation(() => {});
  const cause = Object.assign(new Error('duplicate key (email)=(ana@example.test)'), {
    code: '23505',
  });
  logError('action_failed', new Error('params: ana@example.test', { cause }), { route: '/user' });

  const line = String(output.mock.calls[0][0]);
  expect(JSON.parse(line)).toEqual({
    level: 'error',
    event: 'action_failed',
    error: 'Error',
    code: '23505',
    route: '/user',
  });
  expect(line).not.toContain('ana@');
});

it('accepts anything that can be thrown', () => {
  const output = vi.spyOn(console, 'error').mockImplementation(() => {});
  for (const value of [undefined, null, 'text', 42]) logError('odd', value);
  expect(output).toHaveBeenCalledTimes(4);
});

it('hides the values of a failed query and leaves other errors alone', () => {
  const error = vi.fn();
  const target = { error };
  hideQueryValues(target);
  const failed = Object.assign(new Error('Failed query\nparams: ana@example.test'), {
    query: 'select $1',
    params: ['ana@example.test'],
    cause: Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }),
  });
  const other = new Error('other');
  target.error('x', failed, other);

  expect(JSON.stringify(error.mock.calls[0])).not.toContain('ana@');
  expect(error.mock.calls[0][1]).toMatchObject({ query: 'select $1', code: 'ECONNREFUSED' });
  expect(error.mock.calls[0][2]).toBe(other);
});
