import { sql } from 'drizzle-orm';
import { boolean, index, pgEnum, pgTable, text, uniqueIndex, varchar } from 'drizzle-orm/pg-core';
import { timestamps } from './common';
import { organizationsTable } from './organizations';
import { petsTable } from './pets';
import { usersTable } from './users';

export const adoptionRequestStatusEnum = pgEnum('adoption_request_status', [
  'submitted',
  'in_review',
  'approved',
  'rejected',
  'withdrawn',
  'completed',
]);

export const adoptionHomeEnum = pgEnum('adoption_home', ['house', 'apartment', 'other']);

export const adoptionRequestsTable = pgTable(
  'adoption_requests',
  {
    id: text('id').primaryKey(),
    petId: text('pet_id')
      .notNull()
      .references(() => petsTable.id),
    /** A pet never changes organization, so this copy lets every query filter by it directly. */
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizationsTable.id),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id),
    status: adoptionRequestStatusEnum('status').default('submitted').notNull(),
    phone: varchar('phone', { length: 20 }).notNull(),
    home: adoptionHomeEnum('home').notNull(),
    hasOtherPets: boolean('has_other_pets').notNull(),
    message: text('message').notNull(),
    updatedBy: text('updated_by')
      .notNull()
      .references(() => usersTable.id),
    ...timestamps,
  },
  (table) => [
    index('adoption_requests_organization_idx').on(table.organizationId, table.createdAt, table.id),
    index('adoption_requests_user_idx').on(table.userId, table.createdAt, table.id),
    index('adoption_requests_pet_idx').on(table.petId),
    // These hold even if two requests or two approvals arrive at the same time.
    uniqueIndex('adoption_requests_one_open')
      .on(table.userId, table.petId)
      .where(sql`${table.status} in ('submitted', 'in_review', 'approved')`),
    uniqueIndex('adoption_requests_one_approved')
      .on(table.petId)
      .where(sql`${table.status} = 'approved'`),
  ],
).enableRLS();

export type AdoptionRequest = typeof adoptionRequestsTable.$inferSelect;
