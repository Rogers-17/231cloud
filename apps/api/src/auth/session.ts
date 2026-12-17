import type { Db } from '@231cloud/db/client';
import { generateToken, hashToken } from '@231cloud/db/tokens';
import type { User } from '@231cloud/db/schema/users';
import type { Request, Response } from 'express';
import type { AuthContext } from '../http/define-route.ts';
import * as repo from '../modules/auth/repo.ts';
import { clearSessionCookie, readSessionToken } from './cookies.ts';
import { csrfTokenFor } from './tokens.ts';

/** ACC-2 / X-15: 14 days idle, 30 days at most. */
export const SESSION_IDLE_MS = 14 * 24 * 60 * 60 * 1000;
export const SESSION_ABSOLUTE_MS = 30 * 24 * 60 * 60 * 1000;
/** The sliding expiry is written at most this often per session. */
export const SESSION_TOUCH_MS = 60 * 60 * 1000;

export interface SessionServiceDeps {
  db: Db;
  sessionSecret: string;
  now?: () => Date;
}

export function createSessionService({
  db,
  sessionSecret,
  now = () => new Date(),
}: SessionServiceDeps) {
  function context(user: User, session: { id: string }): AuthContext {
    return {
      user,
      sessionId: session.id,
      csrfToken: csrfTokenFor(sessionSecret, session.id),
    };
  }

  return {
    now,

    /** Reads the cookie and returns the signed-in user, or null. Ends sessions that expired. */
    async authenticate(req: Request, res: Response): Promise<AuthContext | null> {
      const token = readSessionToken(req);
      if (!token) return null;
      const found = await repo.findSessionByTokenHash(db, hashToken(token));
      const at = now();
      if (
        !found ||
        found.session.revokedAt ||
        found.session.expiresAt <= at ||
        found.session.absoluteExpiresAt <= at ||
        found.user.status !== 'active'
      ) {
        clearSessionCookie(res);
        return null;
      }
      if (at.getTime() - found.session.lastSeenAt.getTime() >= SESSION_TOUCH_MS) {
        const idle = new Date(at.getTime() + SESSION_IDLE_MS);
        await repo.touchSession(
          db,
          found.session.id,
          at,
          idle < found.session.absoluteExpiresAt ? idle : found.session.absoluteExpiresAt,
        );
      }
      return context(found.user, found.session);
    },

    /** Starts a session for `user` and returns the raw cookie token (shown once, never stored). */
    async start(
      tx: Parameters<typeof repo.insertSession>[0],
      user: User,
      client: { ip: string | null; userAgent: string | null },
    ): Promise<{ token: string; auth: AuthContext; maxAgeSeconds: number }> {
      const at = now();
      const token = generateToken();
      const absoluteExpiresAt = new Date(at.getTime() + SESSION_ABSOLUTE_MS);
      const session = await repo.insertSession(tx, {
        userId: user.id,
        tokenHash: hashToken(token),
        ip: client.ip,
        userAgent: client.userAgent,
        lastSeenAt: at,
        expiresAt: new Date(at.getTime() + SESSION_IDLE_MS),
        absoluteExpiresAt,
      });
      return {
        token,
        auth: context(user, session),
        maxAgeSeconds: SESSION_ABSOLUTE_MS / 1000,
      };
    },
  };
}

export type SessionService = ReturnType<typeof createSessionService>;
