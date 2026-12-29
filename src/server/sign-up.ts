import 'server-only';

import { db } from '@/db';
import { usersTable } from '@/db/schema';
import { signUpProfileSchema } from '@/lib/schemas/user';
import { createClient } from '@/lib/supabase/server';

/**
 * Creates the profile of a person who signed up, once Auth accepts their email. Safe to repeat: it
 * runs on every sign-in without a profile, so an interrupted sign-up completes itself. Returns
 * false when the account did not come from the sign-up form.
 *
 * The person controls everything in `user_metadata`. Only the names are read from it, and the role
 * always is the default one.
 */
export async function completeSignUp(): Promise<boolean> {
  const { data } = await (await createClient()).auth.getUser();
  const { user } = data;
  if (!user?.email || !user.email_confirmed_at) return false;

  const profile = signUpProfileSchema.safeParse(user.user_metadata);
  if (!profile.success) return false;

  const created = await db
    .insert(usersTable)
    .values({ id: user.id, email: user.email.toLowerCase(), ...profile.data })
    // Two tabs may arrive together, and another profile may already use the email.
    .onConflictDoNothing()
    .returning({ id: usersTable.id });
  return created.length > 0;
}
