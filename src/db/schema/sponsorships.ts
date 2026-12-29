import { sql } from 'drizzle-orm';
import { check, index, integer, pgEnum, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { timestamps } from './common';
import { organizationsTable } from './organizations';
import { petsTable } from './pets';
import { usersTable } from './users';

/** `cancelled` is the person's decision. `ended` happens when the pet no longer needs support. */
export const sponsorshipStatusEnum = pgEnum('sponsorship_status', ['active', 'cancelled', 'ended']);

/** A monthly pledge. The application does not charge, and stores no payment data. */
export const sponsorshipsTable = pgTable(
  'sponsorships',
  {
    id: text('id').primaryKey(),
    petId: text('pet_id')
      .notNull()
      .references(() => petsTable.id),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizationsTable.id),
    userId: text('user_id')
      .notNull()
      .references(() => usersTable.id),
    /** Whole Mexican pesos per month. */
    monthlyAmount: integer('monthly_amount').notNull(),
    status: sponsorshipStatusEnum('status').default('active').notNull(),
    ...timestamps,
  },
  (table) => [
    index('sponsorships_organization_idx').on(table.organizationId),
    index('sponsorships_user_idx').on(table.userId),
    index('sponsorships_pet_idx').on(table.petId),
    check('sponsorships_amount_positive', sql`${table.monthlyAmount} > 0`),
    uniqueIndex('sponsorships_one_active')
      .on(table.userId, table.petId)
      .where(sql`${table.status} = 'active'`),
  ],
).enableRLS();
