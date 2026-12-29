import 'server-only';

/** Builds a contains pattern in which `%`, `_` and `\` are plain characters. */
export function containsPattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, '\\$&')}%`;
}
