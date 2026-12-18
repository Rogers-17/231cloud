import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { organizations } from './organizations.ts';
import { createdAt, timestamptz } from './types.ts';

export const SLUG_RESERVATION_REASONS = ['held', 'takedown'] as const;

/**
 * Addresses that no project uses but nobody else may take: `held` after a project is
 * deleted (only `organization_id` may reuse it until `until`; if that organization is
 * deleted, nobody may), `takedown` after abuse (no end). The fixed reserved list lives in code (`packages/contracts/src/slugs.ts`).
 */
export const slugReservations = pgTable(
  'slug_reservations',
  {
    slug: text().primaryKey(),
    reason: text({ enum: SLUG_RESERVATION_REASONS }).notNull(),
    organizationId: uuid().references(() => organizations.id, { onDelete: 'set null' }),
    until: timestamptz(),
    createdAt: createdAt(),
  },
  (t) => [
    index('slug_reservations_organization_idx').on(t.organizationId),
    check('slug_reservations_reason', sql`${t.reason} in ('held', 'takedown')`),
    check(
      'slug_reservations_held_ends',
      sql`${t.reason} <> 'held' or ${t.until} is not null`,
    ),
  ],
);

export type SlugReservation = typeof slugReservations.$inferSelect;
