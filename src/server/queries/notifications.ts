import 'server-only';

import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import {
  adoptionRequestsTable,
  notificationsTable,
  organizationsTable,
  petsTable,
} from '@/db/schema';
import type { PaginationOptions } from '@/lib/types';
import { requireActor } from '../access';
import { paginate } from '../paginate';

export async function listNotifications(options?: PaginationOptions) {
  const actor = await requireActor();
  const where = eq(notificationsTable.userId, actor.id);

  const { data, pagination } = await paginate(
    options,
    () => db.$count(notificationsTable, where),
    ({ limit, offset }) =>
      db
        .select({
          id: notificationsTable.id,
          status: notificationsTable.status,
          readAt: notificationsTable.readAt,
          createdAt: notificationsTable.createdAt,
          requestId: notificationsTable.requestId,
          applicantId: adoptionRequestsTable.userId,
          petName: petsTable.name,
          slug: organizationsTable.slug,
        })
        .from(notificationsTable)
        .innerJoin(
          adoptionRequestsTable,
          eq(notificationsTable.requestId, adoptionRequestsTable.id),
        )
        .innerJoin(petsTable, eq(adoptionRequestsTable.petId, petsTable.id))
        .innerJoin(
          organizationsTable,
          eq(adoptionRequestsTable.organizationId, organizationsTable.id),
        )
        .where(where)
        .orderBy(desc(notificationsTable.createdAt), desc(notificationsTable.id))
        .limit(limit)
        .offset(offset),
  );
  return {
    pagination,
    data: data.map(({ applicantId, slug, requestId, ...notification }) => ({
      ...notification,
      // Reviewers open the request in their organization, where access is checked again.
      href: applicantId === actor.id ? '/user/requests' : `/org/${slug}/requests/${requestId}`,
    })),
  };
}

export async function countUnreadNotifications(): Promise<number> {
  const actor = await requireActor();
  return db.$count(
    notificationsTable,
    and(eq(notificationsTable.userId, actor.id), isNull(notificationsTable.readAt)),
  );
}
