import type { DbExecutor } from '@231cloud/db/client';
import { sessions, type NewSession, type Session } from '@231cloud/db/schema/sessions';
import { users, type User } from '@231cloud/db/schema/users';
import { and, eq, isNull, sql } from 'drizzle-orm';

export async function findUserByEmail(
  db: DbExecutor,
  email: string,
): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return user;
}

export async function findUserById(
  db: DbExecutor,
  id: string,
): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.id, id));
  return user;
}

export async function findSessionByTokenHash(
  db: DbExecutor,
  tokenHash: Buffer,
): Promise<{ session: Session; user: User } | undefined> {
  const [row] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.tokenHash, tokenHash));
  return row;
}

export async function insertSession(
  db: DbExecutor,
  session: NewSession,
): Promise<Session> {
  const [row] = await db.insert(sessions).values(session).returning();
  if (!row) throw new Error('session insert returned nothing');
  return row;
}

export async function touchSession(
  db: DbExecutor,
  id: string,
  lastSeenAt: Date,
  expiresAt: Date,
): Promise<void> {
  await db.update(sessions).set({ lastSeenAt, expiresAt }).where(eq(sessions.id, id));
}

/** Revokes the session a cookie points to, if any (sign-in rotation). */
export async function revokeSessionByTokenHash(
  db: DbExecutor,
  tokenHash: Buffer,
  at: Date,
): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: at })
    .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt)));
}

export async function revokeSession(db: DbExecutor, id: string, at: Date): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: at })
    .where(and(eq(sessions.id, id), isNull(sessions.revokedAt)));
}

/** Revokes every live session of a user (password reset). Returns how many. */
export async function revokeAllSessions(
  db: DbExecutor,
  userId: string,
  at: Date,
): Promise<number> {
  const rows = await db
    .update(sessions)
    .set({ revokedAt: at })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .returning({ id: sessions.id });
  return rows.length;
}

export async function recordSignIn(
  db: DbExecutor,
  userId: string,
  at: Date,
  newHash?: string,
): Promise<void> {
  await db
    .update(users)
    .set({ lastSignInAt: at, ...(newHash ? { passwordHash: newHash } : {}) })
    .where(eq(users.id, userId));
}

export async function markEmailVerified(
  db: DbExecutor,
  userId: string,
  at: Date,
): Promise<void> {
  await db
    .update(users)
    .set({
      emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, ${at.toISOString()}::timestamptz)`,
    })
    .where(eq(users.id, userId));
}

export async function setPasswordHash(
  db: DbExecutor,
  userId: string,
  passwordHash: string,
): Promise<void> {
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
}
