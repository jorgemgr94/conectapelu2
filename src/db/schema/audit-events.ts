import { index, jsonb, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { organizationsTable } from './organizations';
import { usersTable } from './users';

export const auditEntityEnum = pgEnum('audit_entity', [
  'user',
  'organization',
  'organization_member',
  'pet',
  'adoption_request',
  'sponsorship',
]);

/** Append-only history of sensitive changes. Never store names, emails or free text here. */
export const auditEventsTable = pgTable(
  'audit_events',
  {
    id: text('id').primaryKey(),
    actorId: text('actor_id')
      .notNull()
      .references(() => usersTable.id),
    action: text('action').notNull(),
    entity: auditEntityEnum('entity').notNull(),
    entityId: text('entity_id').notNull(),
    organizationId: text('organization_id').references(() => organizationsTable.id),
    /** Previous and next values of the changed state, such as a role or a status. */
    change: jsonb('change').$type<Record<string, string | null>>(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [index('audit_events_entity_idx').on(table.entity, table.entityId, table.createdAt)],
).enableRLS();
