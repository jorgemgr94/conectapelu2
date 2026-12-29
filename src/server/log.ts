/**
 * Writes one JSON line per failure. Error messages are left out on purpose: a database error
 * includes the values of the query, which can be emails, phone numbers or addresses.
 */
export function logError(event: string, error: unknown, details: Record<string, string> = {}) {
  const cause = error instanceof Error && error.cause ? error.cause : error;
  const { code, digest } = (cause ?? {}) as { code?: unknown; digest?: unknown };
  console.error(
    JSON.stringify({
      level: 'error',
      event,
      error: error instanceof Error ? error.name : 'UnknownError',
      ...(typeof code === 'string' && { code }),
      ...(typeof digest === 'string' && { digest }),
      ...details,
    }),
  );
}

/**
 * Next.js prints every uncaught error in full, and Drizzle adds the values of the failed query to
 * it. This replaces those errors with their query text and cause before they are printed.
 */
export function hideQueryValues(target: Pick<Console, 'error'> = console) {
  const print = target.error.bind(target);
  target.error = (...values: unknown[]) => print(...values.map(withoutValues));
}

function withoutValues(value: unknown) {
  if (!(value instanceof Error) || !('query' in value) || !('params' in value)) return value;
  const { code } = (value.cause ?? {}) as { code?: string };
  const { digest } = value as { digest?: string };
  return { error: 'Failed query', query: value.query, code, digest };
}
