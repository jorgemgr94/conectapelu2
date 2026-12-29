import 'server-only';

import { and, eq, type SQL } from 'drizzle-orm';
import { sponsorshipsTable } from '@/db/schema';
import { recordAudit, type Transaction } from './audit';

/** Closes the active pledges that match, and returns how many there were. */
export async function closeSponsorships(
  tx: Transaction,
  { actorId, filter, to }: { actorId: string; filter: SQL | undefined; to: 'cancelled' | 'ended' },
): Promise<number> {
  const closed = await tx
    .update(sponsorshipsTable)
    .set({ status: to, updatedAt: new Date().toISOString() })
    .where(and(filter, eq(sponsorshipsTable.status, 'active')))
    .returning();
  for (const sponsorship of closed) {
    await recordAudit(tx, {
      actorId,
      action: 'sponsorship.status_changed',
      entity: 'sponsorship',
      entityId: sponsorship.id,
      organizationId: sponsorship.organizationId,
      change: { from: 'active', to },
    });
  }
  return closed.length;
}

/** For a pet that no longer needs support, because it was adopted, died or was archived. */
export async function endSponsorships(tx: Transaction, actorId: string, petId: string) {
  await closeSponsorships(tx, { actorId, filter: eq(sponsorshipsTable.petId, petId), to: 'ended' });
}
