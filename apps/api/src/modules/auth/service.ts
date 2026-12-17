import type { Me } from '@231cloud/contracts/auth';
import { createAccount } from '@231cloud/db/accounts';
import type { Db, DbExecutor } from '@231cloud/db/client';
import type { User } from '@231cloud/db/schema/users';
import { consumeEmailToken, expireEmailTokens, hashToken } from '@231cloud/db/tokens';
import { jobsDb, type JobSender } from '@231cloud/jobs/boss';
import { QUEUES, type AuthEmailJob } from '@231cloud/jobs/queues';
import {
  burnPasswordCheck,
  hashPassword,
  needsRehash,
  passwordProblem,
  verifyPassword,
} from '../../auth/password.ts';
import type { SessionService } from '../../auth/session.ts';
import { AppError } from '../../errors.ts';
import type { AuthContext } from '../../http/define-route.ts';
import type { RequestInfo } from '../../http/request-info.ts';
import { Guard, tooManyAttempts } from '../../rate-limit/guard.ts';
import type { LimiterFactory } from '../../rate-limit/limiter.ts';
import { insertAuditLog } from '../audit/repo.ts';
import { findPersonalOrganizationId } from '../me/repo.ts';
import { AUTH_LIMITS, type AuthLimitName } from './limits.ts';
import * as repo from './repo.ts';

export interface AuthServiceDeps {
  db: Db;
  jobs: JobSender;
  sessions: SessionService;
  limiterFactory: LimiterFactory;
}

const WRONG_CREDENTIALS = 'Email or password is wrong.';
const LINK_INVALID = 'This link is invalid or has expired. Request a new one.';

/** Rate-limit key for an email address (case and spaces don't make a new key). */
export function emailKey(email: string): string {
  return email.trim().toLowerCase();
}

function passwordError(message: string): AppError {
  return new AppError(400, 'VALIDATION_FAILED', 'Check the highlighted fields.', [
    { path: 'body.password', message },
  ]);
}

function linkInvalid(): AppError {
  return new AppError(400, 'TOKEN_INVALID', LINK_INVALID);
}

/** The `Me` payload for a user (GET /me and the sign-in response). */
export async function toMe(
  db: DbExecutor,
  user: User,
  auth: Pick<AuthContext, 'csrfToken'>,
): Promise<Me> {
  const personalOrganizationId = await findPersonalOrganizationId(db, user.id);
  if (!personalOrganizationId)
    throw new Error(`user ${user.id} has no personal organization`);
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phoneE164,
      timeZone: user.timeZone,
      emailVerified: user.emailVerifiedAt !== null,
      createdAt: user.createdAt.toISOString(),
    },
    personalOrganizationId,
    csrfToken: auth.csrfToken,
  };
}

export function createAuthService({
  db,
  jobs,
  sessions,
  limiterFactory,
}: AuthServiceDeps) {
  const guard = Object.fromEntries(
    Object.entries(AUTH_LIMITS).map(([name, spec]) => [
      name,
      new Guard(limiterFactory, spec),
    ]),
  ) as Record<AuthLimitName, Guard>;

  /** Enqueued in the caller's transaction: no email unless the change commits. */
  async function sendAuthEmail(
    tx: DbExecutor,
    job: AuthEmailJob,
    throttleSeconds: number,
  ): Promise<void> {
    await jobs.send(QUEUES.authEmail, job, {
      db: jobsDb(tx as Parameters<typeof jobsDb>[0]),
      singletonKey: `${job.kind}:${job.userId}`,
      singletonSeconds: throttleSeconds,
    });
  }

  async function refuseIfTooManyBadLinks(ip: string | null): Promise<void> {
    const wait = await guard.badTokenIp.check(ip ?? 'unknown');
    if (wait !== null) throw tooManyAttempts(wait);
  }

  return {
    /** ACC-1. Same response whether or not the email has an account (no enumeration). */
    async register(
      input: { name: string; email: string; password: string },
      info: RequestInfo,
    ): Promise<void> {
      const problem = passwordProblem(input.password, input.email);
      if (problem) throw passwordError(problem);
      await guard.registerIp.take(info.ip ?? 'unknown');
      await guard.registerEmail.take(emailKey(input.email));
      // Hashed even for a taken address, so both paths take the same time.
      const passwordHash = await hashPassword(input.password);
      await db.transaction(async (tx) => {
        const created = await createAccount(tx, {
          email: input.email,
          name: input.name,
          passwordHash,
        });
        if (created) {
          await insertAuditLog(tx, {
            action: 'auth.registered',
            actorUserId: created.user.id,
            organizationId: created.personalOrganizationId,
            targetType: 'user',
            targetId: created.user.id,
            ip: info.ip,
            requestId: info.requestId,
          });
          await sendAuthEmail(tx, { kind: 'verify_email', userId: created.user.id }, 60);
          return;
        }
        const existing = await repo.findUserByEmail(tx, input.email);
        if (existing) {
          await sendAuthEmail(tx, { kind: 'account_exists', userId: existing.id }, 3600);
        }
      });
    },

    /** ACC-2. Rotates any session from the old cookie; returns the new cookie token. */
    async login(
      input: { email: string; password: string },
      info: RequestInfo,
    ): Promise<{ token: string; maxAgeSeconds: number; me: Me }> {
      const ip = info.ip ?? 'unknown';
      const keys = {
        emailIp: `${emailKey(input.email)}|${ip}`,
        email: emailKey(input.email),
        ip,
      };
      const waits = await Promise.all([
        guard.signInFailEmailIp.check(keys.emailIp),
        guard.signInFailEmail.check(keys.email),
        guard.signInFailIp.check(keys.ip),
      ]);
      const wait = Math.max(0, ...waits.map((w) => w ?? 0));
      if (wait > 0) throw tooManyAttempts(wait);

      const user = await repo.findUserByEmail(db, input.email);
      let valid = false;
      if (user) valid = await verifyPassword(user.passwordHash, input.password);
      else await burnPasswordCheck(input.password);

      if (!user || !valid) {
        await guard.signInFailEmailIp.fail(keys.emailIp);
        await guard.signInFailEmail.fail(keys.email);
        await guard.signInFailIp.fail(keys.ip);
        info.log.info({ userId: user?.id ?? null }, 'sign-in failed');
        throw new AppError(401, 'UNAUTHENTICATED', WRONG_CREDENTIALS);
      }
      if (user.status !== 'active') {
        throw new AppError(
          403,
          'FORBIDDEN',
          'This account is suspended. Contact support.',
        );
      }
      await guard.signInFailEmailIp.clear(keys.emailIp);
      await guard.signInFailEmail.clear(keys.email);

      const newHash = needsRehash(user.passwordHash)
        ? await hashPassword(input.password)
        : undefined;
      return db.transaction(async (tx) => {
        const at = sessions.now();
        if (info.cookieToken) {
          await repo.revokeSessionByTokenHash(tx, hashToken(info.cookieToken), at);
        }
        const started = await sessions.start(tx, user, info);
        await repo.recordSignIn(tx, user.id, at, newHash);
        await insertAuditLog(tx, {
          action: 'auth.signed_in',
          actorUserId: user.id,
          targetType: 'session',
          targetId: started.auth.sessionId,
          ip: info.ip,
          requestId: info.requestId,
        });
        return {
          token: started.token,
          maxAgeSeconds: started.maxAgeSeconds,
          me: await toMe(tx, user, started.auth),
        };
      });
    },

    async logout(auth: AuthContext | null, info: RequestInfo): Promise<void> {
      if (!auth) return;
      await db.transaction(async (tx) => {
        await repo.revokeSession(tx, auth.sessionId, sessions.now());
        await insertAuditLog(tx, {
          action: 'auth.signed_out',
          actorUserId: auth.user.id,
          targetType: 'session',
          targetId: auth.sessionId,
          ip: info.ip,
          requestId: info.requestId,
        });
      });
    },

    /** ACC-1: single use, 24 h, and only for the address it was sent to. */
    async verifyEmail(token: string, info: RequestInfo): Promise<void> {
      await refuseIfTooManyBadLinks(info.ip);
      const ok = await db.transaction(async (tx) => {
        const at = sessions.now();
        const used = await consumeEmailToken(tx, {
          token,
          purpose: 'verify_email',
          now: at,
        });
        if (!used) return false;
        const user = await repo.findUserById(tx, used.userId);
        if (!user || emailKey(user.email) !== emailKey(used.email)) return false;
        await repo.markEmailVerified(tx, user.id, at);
        await expireEmailTokens(tx, {
          userId: user.id,
          purpose: 'verify_email',
          now: at,
        });
        await insertAuditLog(tx, {
          action: 'auth.email_verified',
          actorUserId: user.id,
          targetType: 'user',
          targetId: user.id,
          ip: info.ip,
          requestId: info.requestId,
        });
        return true;
      });
      if (!ok) {
        await guard.badTokenIp.fail(info.ip ?? 'unknown');
        throw linkInvalid();
      }
    },

    /** Sends the verification email again. False (nothing sent) when already verified. */
    async resendVerification(auth: AuthContext): Promise<boolean> {
      if (auth.user.emailVerifiedAt) return false;
      await guard.resendUser.take(auth.user.id);
      await db.transaction(async (tx) => {
        await sendAuthEmail(tx, { kind: 'verify_email', userId: auth.user.id }, 60);
      });
      return true;
    },

    /** ACC-3. Always "check your email": never reveals whether the address has an account. */
    async requestPasswordReset(email: string, info: RequestInfo): Promise<void> {
      await guard.resetIp.take(info.ip ?? 'unknown');
      if ((await guard.resetEmail.tryTake(emailKey(email))) !== null) {
        info.log.warn('password reset limit reached; no email sent');
        return;
      }
      const user = await repo.findUserByEmail(db, email);
      if (!user || user.status !== 'active') return;
      await db.transaction(async (tx) => {
        await sendAuthEmail(tx, { kind: 'password_reset', userId: user.id }, 60);
      });
    },

    /** ACC-3: sets the new password, signs out every session, and marks the inbox proven. */
    async confirmPasswordReset(
      input: { token: string; password: string },
      info: RequestInfo,
    ): Promise<void> {
      await refuseIfTooManyBadLinks(info.ip);
      const user = await db.transaction(async (tx) => {
        const at = sessions.now();
        const used = await consumeEmailToken(tx, {
          token: input.token,
          purpose: 'reset_password',
          now: at,
        });
        if (!used) return null;
        const found = await repo.findUserById(tx, used.userId);
        if (!found || emailKey(found.email) !== emailKey(used.email)) return null;
        const problem = passwordProblem(input.password, found.email);
        // Throwing rolls the transaction back, so the link still works with a better password.
        if (problem) throw passwordError(problem);
        await repo.setPasswordHash(tx, found.id, await hashPassword(input.password));
        await repo.markEmailVerified(tx, found.id, at);
        const revoked = await repo.revokeAllSessions(tx, found.id, at);
        await expireEmailTokens(tx, {
          userId: found.id,
          purpose: 'reset_password',
          now: at,
        });
        await insertAuditLog(tx, {
          action: 'auth.password_reset',
          actorUserId: found.id,
          targetType: 'user',
          targetId: found.id,
          after: { sessionsRevoked: revoked },
          ip: info.ip,
          requestId: info.requestId,
        });
        return found;
      });
      if (!user) {
        await guard.badTokenIp.fail(info.ip ?? 'unknown');
        throw linkInvalid();
      }
      // The reset proves control of the inbox, so earlier sign-in failures stop counting.
      await guard.signInFailEmail.clear(emailKey(user.email));
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
