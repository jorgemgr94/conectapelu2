import 'server-only';

import { and, eq, inArray, ne } from 'drizzle-orm';
import {
  type AdoptionRequest,
  notificationsTable,
  organizationMembersTable,
  usersTable,
} from '@/db/schema';
import type { Transaction } from './audit';

/**
 * Tells the other side that a request changed: the reviewers of the organization when the person
 * sends or withdraws it, and the person in every other case. Nobody is told about their own action.
 */
export async function notifyRequestChange(
  tx: Transaction,
  {
    actorId,
    request,
  }: {
    actorId: string;
    request: Pick<AdoptionRequest, 'id' | 'userId' | 'organizationId' | 'status'>;
  },
): Promise<void> {
  const { status } = request;
  let recipients = [request.userId];
  if (status === 'submitted' || status === 'withdrawn') {
    const reviewers = await tx
      .select({ id: organizationMembersTable.userId })
      .from(organizationMembersTable)
      .innerJoin(usersTable, eq(organizationMembersTable.userId, usersTable.id))
      .where(
        and(
          eq(organizationMembersTable.organizationId, request.organizationId),
          inArray(organizationMembersTable.role, ['reviewer', 'org_admin']),
          eq(usersTable.status, 'active'),
          ne(usersTable.id, request.userId),
        ),
      );
    recipients = reviewers.map(({ id }) => id);
  }

  const rows = recipients
    .filter((userId) => userId !== actorId)
    .map((userId) => ({ id: crypto.randomUUID(), userId, requestId: request.id, status }));
  if (rows.length > 0) await tx.insert(notificationsTable).values(rows);
}
