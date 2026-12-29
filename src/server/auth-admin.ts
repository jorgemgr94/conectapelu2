import 'server-only';

import { createClient } from '@supabase/supabase-js';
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

export async function createAuthAccount(email: string, password: string): Promise<string> {
  const { data, error } = await getAdminClient().auth.admin.createUser({
    email,
    password,
    // An administrator vouches for the address.
    email_confirm: true,
  });
  if (error?.code === 'email_exists') throw new ActionError('conflict', { email: 'taken' });
  if (error?.code === 'weak_password') throw new ActionError('invalid', { password: 'invalid' });
  if (error) throw error;
  return data.user.id;
}
