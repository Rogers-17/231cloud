import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { bytea, citext, createdAt, primaryId, timestamptz } from './types.ts';
import { users } from './users.ts';

export const EMAIL_TOKEN_PURPOSES = ['verify_email', 'reset_password'] as const;

/** Single-use links sent by email. Only the SHA-256 hash of the token is stored. */
export const emailTokens = pgTable(
  'email_tokens',
  {
    id: primaryId(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    purpose: text({ enum: EMAIL_TOKEN_PURPOSES }).notNull(),
    /** The address the link was sent to: a link for an old address can't verify a new one. */
    email: citext().notNull(),
    tokenHash: bytea().notNull().unique('email_tokens_token_hash_key'),
    expiresAt: timestamptz().notNull(),
    usedAt: timestamptz(),
    createdAt: createdAt(),
  },
  (t) => [
    index('email_tokens_user_purpose_idx').on(t.userId, t.purpose),
    check(
      'email_tokens_purpose',
      sql`${t.purpose} in ('verify_email', 'reset_password')`,
    ),
    check('email_tokens_token_hash_length', sql`octet_length(${t.tokenHash}) = 32`),
  ],
);

export type EmailToken = typeof emailTokens.$inferSelect;
export type NewEmailToken = typeof emailTokens.$inferInsert;
