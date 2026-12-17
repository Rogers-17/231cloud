import { sql } from 'drizzle-orm';
import { check, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, primaryId, updatedAt } from './types.ts';
import { users } from './users.ts';

export const ORGANIZATION_KINDS = ['personal', 'team'] as const;
export const ORGANIZATION_STATUSES = ['active', 'suspended'] as const;

/**
 * Every tenant-owned row belongs to an organization. Each user has exactly one personal
 * organization (unique `personal_owner_user_id`); deleting that user is refused while it
 * exists, so sites are never removed by a silent cascade.
 */
export const organizations = pgTable(
  'organizations',
  {
    id: primaryId(),
    name: text().notNull(),
    kind: text({ enum: ORGANIZATION_KINDS }).notNull(),
    personalOwnerUserId: uuid()
      .unique('organizations_personal_owner_user_id_key')
      .references(() => users.id, { onDelete: 'restrict' }),
    status: text({ enum: ORGANIZATION_STATUSES }).notNull().default('active'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('organizations_name_length', sql`char_length(${t.name}) between 1 and 100`),
    check('organizations_kind', sql`${t.kind} in ('personal', 'team')`),
    check('organizations_status', sql`${t.status} in ('active', 'suspended')`),
    check(
      'organizations_personal_owner',
      sql`(${t.kind} = 'personal') = (${t.personalOwnerUserId} is not null)`,
    ),
  ],
);

export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
