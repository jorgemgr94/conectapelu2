import { pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import { petsTable } from './pets';
import { usersTable } from './users';

export const favoritesTable = pgTable(
  'favorites',
  {
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id),
    petId: text('pet_id')
      .notNull()
      .references(() => petsTable.id),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .defaultNow()
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.petId] })],
).enableRLS();
