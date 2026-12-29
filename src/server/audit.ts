import 'server-only';

import type { db } from '@/db';
import { auditEventsTable } from '@/db/schema';

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type AuditEvent = Pick<
  typeof auditEventsTable.$inferInsert,
  'actorId' | 'action' | 'entity' | 'entityId' | 'organizationId' | 'change'
>;

/**
 * Records a sensitive change. It needs the transaction that makes the change, so neither can be
 * saved without the other. `change` holds states and roles only, never personal data.
 */
export async function recordAudit(tx: Transaction, event: AuditEvent): Promise<void> {
  await tx.insert(auditEventsTable).values({ id: crypto.randomUUID(), ...event });
}
