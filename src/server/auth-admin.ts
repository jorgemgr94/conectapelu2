import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { clientEnv } from '@/env/client';
import { serverEnv } from '@/env/server';
import { ActionError } from './action';

/** Client with full access to Auth and Storage. Only call it after an access check. */
export function getAdminClient() {
  if (!serverEnv.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for user administration');
  }
  return createClient(clientEnv.NEXT_PUBLIC_SUPABASE_URL, serverEnv.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export interface AuthAccount {
  id: string;
  /** False when the account already existed without a profile, for example after a failed attempt. */
  created: boolean;
}

/**
 * Creates the sign-in account, or takes over one that has no profile. The caller must have checked
 * that no profile uses the email, so an account in use never has its password replaced.
 */
export async function provisionAuthAccount(email: string, password: string): Promise<AuthAccount> {
  const { admin } = getAdminClient().auth;
  // An administrator vouches for the address, so it starts confirmed.
  const credentials = { password, email_confirm: true };

  const { data, error } = await admin.createUser({ email, ...credentials });
  if (!error) return { id: data.user.id, created: true };
  if (error.code === 'weak_password') throw new ActionError('invalid', { password: 'invalid' });
  if (error.code !== 'email_exists') throw error;

  const [account] = await db.execute<{ id: string; has_profile: boolean }>(sql`
    select a.id::text as id, exists (select 1 from public.users u where u.id = a.id::text) as has_profile
    from auth.users a where lower(a.email) = ${email} limit 1
  `);
  if (!account || account.has_profile) throw new ActionError('conflict', { email: 'taken' });

  const update = await admin.updateUserById(account.id, credentials);
  if (update.error) throw update.error;
  return { id: account.id, created: false };
}

export async function deleteAuthAccount(id: string): Promise<void> {
  const { error } = await getAdminClient().auth.admin.deleteUser(id);
  if (error) throw error;
}
