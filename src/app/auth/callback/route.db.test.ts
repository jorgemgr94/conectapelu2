import { eq } from 'drizzle-orm';
import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { usersTable } from '@/db/schema';
import { getTestSession, signInAs } from '@/test/session';
import { GET } from './route';

const auth = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn(), verifyOtp: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { ...auth, getUser: async () => getTestSession() } }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  auth.exchangeCodeForSession.mockResolvedValue({ error: null });
  auth.verifyOtp.mockResolvedValue({ error: null });
});

const open = async (query: string) => {
  const response = await GET(new Request(`https://site.test/auth/callback?${query}`));
  return response.headers.get('location')?.replace('https://site.test', '');
};

it('finishes a sign-up and returns to the requested page', async () => {
  const id = crypto.randomUUID();
  signInAs({
    id,
    email: `${id}@example.test`,
    email_confirmed_at: '2026-01-01T00:00:00Z',
    user_metadata: { firstName: 'Ana', lastName: 'Ruiz' },
  });
  expect(await open('code=abc&next=/pets/1')).toBe('/pets/1');
  expect(await db.query.usersTable.findFirst({ where: eq(usersTable.id, id) })).toMatchObject({
    role: 'user',
  });
});

it('accepts only known kinds of link', async () => {
  expect(await open('token_hash=abc&type=signup&next=/user')).toBe('/user');
  expect(await open('token_hash=abc&type=email_change&next=/user')).toBe(
    '/login?error=invalid_link',
  );
  expect(auth.verifyOtp).toHaveBeenCalledTimes(1);
});

it('sends a failed link to the page where a new one can be requested', async () => {
  auth.exchangeCodeForSession.mockResolvedValue({ error: new Error('expired') });
  expect(await open('code=abc&next=/user')).toBe('/login?error=invalid_link');
  expect(await open('code=abc')).toBe('/forgot-password?error=invalid_link');
  expect(await open('')).toBe('/forgot-password?error=invalid_link');
});

it('never leaves the site', async () => {
  expect(await open('code=abc&next=https://evil.test')).toBe('/reset-password');
  expect(await open('code=abc&next=//evil.test')).toBe('/reset-password');
});
