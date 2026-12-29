'use server';

import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { organizationMembersTable, organizationsTable } from '@/db/schema';
import { getSession } from '@/server/access';
import { logError } from '@/server/log';
import { completeSignUp } from '@/server/sign-up';

/** Chooses the first page after the login from the person's role and memberships. */
export async function getLoginRedirectPath(): Promise<string> {
  try {
    const session = await getSession();
    if (session.state === 'anonymous') return '/login';
    if (session.state === 'missing_profile') {
      return (await completeSignUp()) ? '/user' : '/login?error=user_not_found';
    }
    if (session.state === 'inactive') return '/login?error=inactive';
    if (session.actor.role === 'app_admin') return '/admin/dashboard';

    const [organization] = await db
      .select({ slug: organizationsTable.slug })
      .from(organizationMembersTable)
      .innerJoin(
        organizationsTable,
        eq(organizationMembersTable.organizationId, organizationsTable.id),
      )
      .where(
        and(
          eq(organizationMembersTable.userId, session.actor.id),
          eq(organizationsTable.status, 'active'),
        ),
      )
      .orderBy(asc(organizationMembersTable.createdAt))
      .limit(1);

    return organization ? `/org/${organization.slug}/dashboard` : '/user';
  } catch (error) {
    // Never guess a private destination. The public home works for everyone.
    logError('login_destination_failed', error);
    return '/';
  }
}
