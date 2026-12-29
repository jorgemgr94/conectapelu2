const BASE = 'https://conectapelu2.local';

export function getSafeRedirectPath(value: string | null, fallback: string): string {
  if (!value?.startsWith('/') || value.includes('\\') || !URL.canParse(value, BASE)) {
    return fallback;
  }

  const target = new URL(value, BASE);
  const path = `${target.pathname}${target.search}`;
  // Check the normalized result: `/.//host` starts as a path and becomes another site.
  return target.origin === BASE && !path.startsWith('//') ? path : fallback;
}
