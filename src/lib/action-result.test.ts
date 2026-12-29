import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { issueCode } from './action-result';

const firstCode = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value, { error: issueCode }).error?.issues[0].message;

describe('issueCode', () => {
  it.each([
    [z.string(), undefined, 'required'],
    [z.string().min(1), '', 'required'],
    [z.string().min(8), 'short', 'too_short'],
    [z.string().max(3), 'long', 'too_long'],
    [z.email(), 'not-an-email', 'invalid'],
    [z.enum(['a']), 'b', 'invalid'],
    [z.string().regex(/^a$/, 'custom_code'), 'b', 'custom_code'],
  ])('maps issue %#', (schema, value, code) => {
    expect(firstCode(schema, value)).toBe(code);
  });
});
