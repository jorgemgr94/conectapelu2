import 'server-only';

import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { adoptionRequestsTable, organizationsTable, petsTable } from '@/db/schema';
import { openRequestStatuses } from '@/lib/adoption-requests';
import type { PaginationOptions } from '@/lib/types';
import { getSession, requireActor } from '../access';
import { paginate } from '../paginate';

/** The person's own requests. The pet stays visible to them even after it leaves the catalog. */
export async function listOwnRequests(options?: PaginationOptions) {
  const actor = await requireActor();
  const where = eq(adoptionRequestsTable.userId, actor.id);

  return paginate(
    options,
    () => db.$count(adoptionRequestsTable, where),
    ({ limit, offset }) =>
      db
        .select({
          id: adoptionRequestsTable.id,
          status: adoptionRequestsTable.status,
          createdAt: adoptionRequestsTable.createdAt,
          petName: petsTable.name,
          petImage: petsTable.image,
          organizationName: organizationsTable.name,
        })
        .from(adoptionRequestsTable)
        .innerJoin(petsTable, eq(adoptionRequestsTable.petId, petsTable.id))
        .innerJoin(
          organizationsTable,
          eq(adoptionRequestsTable.organizationId, organizationsTable.id),
        )
        .where(where)
        .orderBy(desc(adoptionRequestsTable.createdAt), desc(adoptionRequestsTable.id))
        .limit(limit)
        .offset(offset),
  );
}

/** Whether the person already has an open request for the pet. False for visitors. */
export async function hasOpenRequest(petId: string): Promise<boolean> {
  const session = await getSession();
  if (session.state !== 'active') return false;
  const found = await db.$count(
    adoptionRequestsTable,
    and(
      eq(adoptionRequestsTable.userId, session.actor.id),
      eq(adoptionRequestsTable.petId, petId),
      inArray(adoptionRequestsTable.status, openRequestStatuses),
    ),
  );
  return found > 0;
}
