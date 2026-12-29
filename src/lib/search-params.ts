/** Returns a URL value only when it is one of the allowed options. */
export function oneOf<const T extends string>(
  value: string | string[] | undefined,
  options: readonly T[],
): T | undefined {
  return options.find((option) => option === value);
}

/** Reads free text from the URL, limited so a crafted link cannot send a huge search. */
export function textParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value.trim().slice(0, 100) || undefined : undefined;
}

export function pageParam(value: string | string[] | undefined): number {
  const page = typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : 1;
  return Math.max(1, page);
}
