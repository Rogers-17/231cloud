import { sql } from 'drizzle-orm';
import { check, pgTable, text } from 'drizzle-orm/pg-core';
import { citext, createdAt, primaryId, timestamptz, updatedAt } from './types.ts';

export const PLATFORM_ROLES = ['user', 'admin'] as const;
export const USER_STATUSES = ['active', 'suspended', 'pending_deletion'] as const;

export const users = pgTable(
  'users',
  {
    id: primaryId(),
    email: citext().notNull().unique('users_email_key'),
    passwordHash: text().notNull(),
    emailVerifiedAt: timestamptz(),
    name: text().notNull(),
    phoneE164: text('phone_e164'),
    timeZone: text().notNull().default('Africa/Monrovia'),
    platformRole: text({ enum: PLATFORM_ROLES }).notNull().default('user'),
    status: text({ enum: USER_STATUSES }).notNull().default('active'),
    lastSignInAt: timestamptz(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('users_email_length', sql`char_length(${t.email}) between 3 and 254`),
    check('users_name_length', sql`char_length(${t.name}) between 1 and 100`),
    check('users_phone_e164', sql`${t.phoneE164} ~ '^\\+[1-9][0-9]{7,14}$'`),
    check('users_platform_role', sql`${t.platformRole} in ('user', 'admin')`),
    check(
      'users_status',
      sql`${t.status} in ('active', 'suspended', 'pending_deletion')`,
    ),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
