import type { z } from 'zod';

export type ActionErrorCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'invalid'
  | 'not_found'
  | 'conflict'
  | 'unexpected';

/** Field name to message code. The interface translates codes with the `FormErrors` messages. */
export type FieldErrors = Record<string, string>;

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: ActionErrorCode; fieldErrors?: FieldErrors };

type Issue = Parameters<z.core.$ZodErrorMap>[0];

/** Turns validation issues into codes shared by the browser and the server. */
export function issueCode(issue: Issue): string {
  if (issue.code === 'invalid_type' && issue.input === undefined) return 'required';
  if ((issue.code === 'too_small' || issue.code === 'too_big') && issue.origin === 'number') {
    return 'out_of_range';
  }
  if (issue.code === 'too_small') return issue.minimum === 1 ? 'required' : 'too_short';
  if (issue.code === 'too_big') return 'too_long';
  return 'invalid';
}
