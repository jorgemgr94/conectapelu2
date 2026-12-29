import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { adoptionRequestStatusEnum, adoptionRequestsTable } from './adoption-requests';
import { usersTable } from './users';

/** Tells one person that an adoption request changed. The text is built when it is shown. */
export const notificationsTable = pgTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id),
    requestId: text('request_id')
      .notNull()
      .references(() => adoptionRequestsTable.id),
    /** The status the request had just reached. It may have changed again since. */
    status: adoptionRequestStatusEnum('status').notNull(),
    readAt: timestamp('read_at', { withTimezone: true, mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [index('notifications_user_idx').on(table.userId, table.createdAt, table.id)],
).enableRLS();
