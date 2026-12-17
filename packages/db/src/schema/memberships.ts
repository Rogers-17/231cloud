import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { organizations } from './organizations.ts';
import { createdAt, primaryId, updatedAt } from './types.ts';
import { users } from './users.ts';

export const MEMBERSHIP_ROLES = ['owner', 'admin', 'editor', 'billing'] as const;

/** A user's role in an organization (ACC-5). "At least one owner" is enforced in 1.6. */
export const memberships = pgTable(
  'memberships',
  {
    id: primaryId(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text({ enum: MEMBERSHIP_ROLES }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique('memberships_organization_user_key').on(t.organizationId, t.userId),
    index('memberships_user_idx').on(t.userId),
    check('memberships_role', sql`${t.role} in ('owner', 'admin', 'editor', 'billing')`),
  ],
);

export type Membership = typeof memberships.$inferSelect;
export type NewMembership = typeof memberships.$inferInsert;
