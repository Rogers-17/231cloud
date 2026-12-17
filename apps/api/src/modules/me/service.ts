import type { Me, SessionSummary } from '@231cloud/contracts/auth';
import type { UpdateProfileBody } from '@231cloud/contracts/profile';
import type { Db } from '@231cloud/db/client';
import { AppError } from '../../errors.ts';
import type { AuthContext } from '../../http/define-route.ts';
import type { RequestInfo } from '../../http/request-info.ts';
import { insertAuditLog } from '../audit/repo.ts';
import { toMe } from '../auth/service.ts';
import * as repo from './repo.ts';

export function createMeService({ db, now }: { db: Db; now: () => Date }) {
  return {
    async me(auth: AuthContext): Promise<Me> {
      return toMe(db, auth.user, auth);
    },

    /** ACC-4. The audit entry keeps only the profile fields that changed. */
    async updateProfile(
      auth: AuthContext,
      body: UpdateProfileBody,
      info: RequestInfo,
    ): Promise<Me> {
      const changes: { name?: string; phoneE164?: string | null; timeZone?: string } = {};
      if (body.name !== undefined) changes.name = body.name;
      if (body.phone !== undefined) changes.phoneE164 = body.phone;
      if (body.timeZone !== undefined) changes.timeZone = body.timeZone;
      const before = Object.fromEntries(
        Object.keys(changes).map((key) => [key, auth.user[key as keyof typeof changes]]),
      );
      return db.transaction(async (tx) => {
        const user = await repo.updateUser(tx, auth.user.id, changes);
        await insertAuditLog(tx, {
          action: 'user.profile_updated',
          actorUserId: user.id,
          targetType: 'user',
          targetId: user.id,
          before,
          after: changes,
          ip: info.ip,
          requestId: info.requestId,
        });
        return toMe(tx, user, auth);
      });
    },

    async listSessions(auth: AuthContext): Promise<SessionSummary[]> {
      const rows = await repo.listLiveSessions(db, auth.user.id, now());
      return rows.map((s) => ({
        id: s.id,
        current: s.id === auth.sessionId,
        userAgent: s.userAgent,
        ip: s.ip,
        createdAt: s.createdAt.toISOString(),
        lastSeenAt: s.lastSeenAt.toISOString(),
      }));
    },

    /** Signs out one of your sessions. Someone else's session id is a 404, never a 403. */
    async revokeSession(
      auth: AuthContext,
      sessionId: string,
      info: RequestInfo,
    ): Promise<void> {
      await db.transaction(async (tx) => {
        const revoked = await repo.revokeOwnSession(tx, auth.user.id, sessionId, now());
        if (!revoked) throw new AppError(404, 'NOT_FOUND', 'Session not found.');
        await insertAuditLog(tx, {
          action: 'auth.session_revoked',
          actorUserId: auth.user.id,
          targetType: 'session',
          targetId: sessionId,
          ip: info.ip,
          requestId: info.requestId,
        });
      });
    },

    async revokeOtherSessions(auth: AuthContext, info: RequestInfo): Promise<void> {
      await db.transaction(async (tx) => {
        const count = await repo.revokeOtherSessions(
          tx,
          auth.user.id,
          auth.sessionId,
          now(),
        );
        await insertAuditLog(tx, {
          action: 'auth.session_revoked',
          actorUserId: auth.user.id,
          targetType: 'user',
          targetId: auth.user.id,
          after: { otherSessionsRevoked: count },
          ip: info.ip,
          requestId: info.requestId,
        });
      });
    },
  };
}

export type MeService = ReturnType<typeof createMeService>;
