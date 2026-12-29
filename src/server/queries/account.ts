import 'server-only';

import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { adoptionRequestsTable, sponsorshipsTable } from '@/db/schema';
import { openRequestStatuses } from '@/lib/adoption-requests';
import { requireActor } from '../access';
import { countFavorites } from './favorites';

/** Figures for the personal dashboard. */
export async function summarizeAccount() {
  const actor = await requireActor();
  const [favorites, openRequests, sponsorships] = await Promise.all([
    countFavorites(),
    db.$count(
      adoptionRequestsTable,
      and(
        eq(adoptionRequestsTable.userId, actor.id),
        inArray(adoptionRequestsTable.status, openRequestStatuses),
      ),
    ),
    db.$count(
      sponsorshipsTable,
      and(eq(sponsorshipsTable.userId, actor.id), eq(sponsorshipsTable.status, 'active')),
    ),
  ]);
  return { favorites, openRequests, sponsorships };
}
