import 'server-only';

import { unstable_rethrow } from 'next/navigation';
import type { z } from 'zod';
import {
  type ActionErrorCode,
  type ActionResult,
  type FieldErrors,
  issueCode,
} from '@/lib/action-result';

/** An expected failure. Throw it from an action or from the rules an action calls. */
export class ActionError extends Error {
  constructor(
    readonly code: Exclude<ActionErrorCode, 'unexpected'>,
    readonly fieldErrors?: FieldErrors,
  ) {
    super(code);
    this.name = 'ActionError';
  }
}

export function parseInput<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): z.output<Schema> {
  const result = schema.safeParse(input, { error: issueCode });
  if (result.success) return result.data;

  const fieldErrors: FieldErrors = {};
  for (const issue of result.error.issues) {
    fieldErrors[String(issue.path[0] ?? 'form')] ??= issue.message;
  }
  throw new ActionError('invalid', fieldErrors);
}

/**
 * Gives every action the same result. Expected failures keep their code; anything else becomes
 * `unexpected`, so database details never reach the browser.
 */
export async function runAction<T>(handler: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await handler() };
  } catch (error) {
    // Let Next.js handle its own redirects and not-found signals.
    unstable_rethrow(error);
    if (error instanceof ActionError) {
      return { ok: false, code: error.code, fieldErrors: error.fieldErrors };
    }
    console.error('Action failed', error instanceof Error ? error.name : 'UnknownError');
    return { ok: false, code: 'unexpected' };
  }
}

/** Detects a unique constraint violation, including the one Drizzle wraps as a cause. */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  const cause = error instanceof Error && error.cause ? error.cause : error;
  if (!cause || typeof cause !== 'object') return false;
  const { code, constraint_name } = cause as { code?: string; constraint_name?: string };
  return code === '23505' && constraint_name === constraint;
}
