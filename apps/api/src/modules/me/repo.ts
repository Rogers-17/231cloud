import type { DbExecutor } from '@231cloud/db/client';
import { organizations } from '@231cloud/db/schema/organizations';
import { sessions, type Session } from '@231cloud/db/schema/sessions';
import { users, type User } from '@231cloud/db/schema/users';
import { and, desc, eq, gt, isNull, ne } from 'drizzle-orm';

export async function findPersonalOrganizationId(
  db: DbExecutor,
  userId: string,
): Promise<string | undefined> {
  const [row] = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.personalOwnerUserId, userId));
  return row?.id;
}

export async function updateUser(
  db: DbExecutor,
  userId: string,
  changes: Partial<Pick<User, 'name' | 'phoneE164' | 'timeZone'>>,
): Promise<User> {
  const [user] = await db
    .update(users)
    .set(changes)
    .where(eq(users.id, userId))
    .returning();
  if (!user) throw new Error('user update returned nothing');
  return user;
}

/** Live sessions of one user, most recently used first. Always scoped by `userId`. */
export async function listLiveSessions(
  db: DbExecutor,
  userId: string,
  now: Date,
): Promise<Session[]> {
  return db
    .select()
    .from(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now),
        gt(sessions.absoluteExpiresAt, now),
      ),
    )
    .orderBy(desc(sessions.lastSeenAt));
}

/** Revokes one of the user's own sessions. False when it isn't theirs or has already ended. */
export async function revokeOwnSession(
  db: DbExecutor,
  userId: string,
  sessionId: string,
  at: Date,
): Promise<boolean> {
  const rows = await db
    .update(sessions)
    .set({ revokedAt: at })
    .where(
      and(
        eq(sessions.id, sessionId),
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
      ),
    )
    .returning({ id: sessions.id });
  return rows.length > 0;
}

export async function revokeOtherSessions(
  db: DbExecutor,
  userId: string,
  keepId: string,
  at: Date,
): Promise<number> {
  const rows = await db
    .update(sessions)
    .set({ revokedAt: at })
    .where(
      and(
        eq(sessions.userId, userId),
        ne(sessions.id, keepId),
        isNull(sessions.revokedAt),
      ),
    )
    .returning({ id: sessions.id });
  return rows.length;
}
