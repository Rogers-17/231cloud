import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import type { DbExecutor } from './client.ts';
import { emailTokens, type EMAIL_TOKEN_PURPOSES } from './schema/email-tokens.ts';

export type EmailTokenPurpose = (typeof EMAIL_TOKEN_PURPOSES)[number];

/** How long a link works (ACC-1: 24 h, ACC-3: 1 h). */
export const EMAIL_TOKEN_TTL_MS: Record<EmailTokenPurpose, number> = {
  verify_email: 24 * 60 * 60 * 1000,
  reset_password: 60 * 60 * 1000,
};

/** 32 random bytes, base64url (43 characters). Used for session cookies and email links. */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Only this hash is stored, so a database leak doesn't reveal usable tokens. */
export function hashToken(token: string): Buffer {
  return createHash('sha256').update(token, 'utf8').digest();
}

/**
 * Creates a single-use link token and returns the raw value (to put in the email). Older
 * unused tokens of the same purpose stop working.
 */
export async function issueEmailToken(
  tx: DbExecutor,
  input: { userId: string; purpose: EmailTokenPurpose; email: string; now?: Date },
): Promise<string> {
  const now = input.now ?? new Date();
  await tx
    .update(emailTokens)
    .set({ expiresAt: now })
    .where(
      and(
        eq(emailTokens.userId, input.userId),
        eq(emailTokens.purpose, input.purpose),
        isNull(emailTokens.usedAt),
        gt(emailTokens.expiresAt, now),
      ),
    );
  const token = generateToken();
  await tx.insert(emailTokens).values({
    userId: input.userId,
    purpose: input.purpose,
    email: input.email,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + EMAIL_TOKEN_TTL_MS[input.purpose]),
  });
  return token;
}

/**
 * Marks a valid token as used and returns who it belongs to, or null when it is unknown,
 * used, expired or for another purpose. Row-locked, so two requests can't both use it.
 */
export async function consumeEmailToken(
  tx: DbExecutor,
  input: { token: string; purpose: EmailTokenPurpose; now?: Date },
): Promise<{ userId: string; email: string } | null> {
  const now = input.now ?? new Date();
  const [row] = await tx
    .select({ id: emailTokens.id, userId: emailTokens.userId, email: emailTokens.email })
    .from(emailTokens)
    .where(
      and(
        eq(emailTokens.tokenHash, hashToken(input.token)),
        eq(emailTokens.purpose, input.purpose),
        isNull(emailTokens.usedAt),
        gt(emailTokens.expiresAt, now),
      ),
    )
    .for('update');
  if (!row) return null;
  await tx.update(emailTokens).set({ usedAt: now }).where(eq(emailTokens.id, row.id));
  return { userId: row.userId, email: row.email };
}

/** Ends every unused token of a purpose for a user (after a reset or verification). */
export async function expireEmailTokens(
  tx: DbExecutor,
  input: { userId: string; purpose: EmailTokenPurpose; now?: Date },
): Promise<void> {
  const now = input.now ?? new Date();
  await tx
    .update(emailTokens)
    .set({ expiresAt: sql`least(${emailTokens.expiresAt}, ${now})` })
    .where(
      and(
        eq(emailTokens.userId, input.userId),
        eq(emailTokens.purpose, input.purpose),
        isNull(emailTokens.usedAt),
      ),
    );
}
