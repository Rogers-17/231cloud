import { sql } from 'drizzle-orm';
import { check, index, inet, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { bytea, createdAt, primaryId, timestamptz, updatedAt } from './types.ts';
import { users } from './users.ts';

/**
 * Server-side sessions. Only the SHA-256 hash of the cookie token is stored. The CSRF token
 * is derived from the session id (HMAC with SESSION_SECRET), so it needs no column.
 */
export const sessions = pgTable(
  'sessions',
  {
    id: primaryId(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: bytea().notNull().unique('sessions_token_hash_key'),
    ip: inet(),
    userAgent: text(),
    lastSeenAt: timestamptz().notNull().defaultNow(),
    /** Idle limit: slides forward on activity (14 days, ACC-2). */
    expiresAt: timestamptz().notNull(),
    /** Hard limit: the session ends here whatever the activity. */
    absoluteExpiresAt: timestamptz().notNull(),
    revokedAt: timestamptz(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('sessions_active_user_idx')
      .on(t.userId)
      .where(sql`${t.revokedAt} is null`),
    check('sessions_token_hash_length', sql`octet_length(${t.tokenHash}) = 32`),
    check('sessions_user_agent_length', sql`char_length(${t.userAgent}) <= 512`),
    check('sessions_expiry_order', sql`${t.expiresAt} <= ${t.absoluteExpiresAt}`),
  ],
);

export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
