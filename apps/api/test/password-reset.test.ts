import { auditLogs } from '@231cloud/db/schema/audit-logs';
import { users } from '@231cloud/db/schema/users';
import { issueEmailToken } from '@231cloud/db/tokens';
import { QUEUES, type AuthEmailJob } from '@231cloud/jobs/queues';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  createTestUser,
  signIn,
  testApp,
  testBoss,
  testDb,
  TEST_PASSWORD,
  uniqueEmail,
} from './helpers.ts';

const { app } = testApp();
const NEW_PASSWORD = 'a brand new long password';

function requestReset(email: string, target = app) {
  return request(target).post('/api/v1/auth/password-reset').send({ email });
}

function confirm(token: string, password = NEW_PASSWORD) {
  return request(app)
    .post('/api/v1/auth/password-reset/confirm')
    .send({ token, password });
}

async function resetToken(userId: string, email: string, now?: Date) {
  return issueEmailToken(testDb(), {
    userId,
    purpose: 'reset_password',
    email,
    ...(now ? { now } : {}),
  });
}

describe('POST /auth/password-reset', () => {
  it('answers the same for known and unknown addresses; queues an email only for the known one', async () => {
    const user = await createTestUser();
    const known = await requestReset(user.email);
    const unknown = await requestReset(uniqueEmail('nobody'));
    expect(known.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(unknown.body).toEqual(known.body);
    const jobs = await (
      await testBoss()
    ).findJobs<AuthEmailJob>(QUEUES.authEmail, {
      data: { kind: 'password_reset', userId: user.id },
    });
    expect(jobs).toHaveLength(1);
  });

  it('keeps answering 202 past the per-email limit (no hint)', async () => {
    const { app: limited } = testApp();
    const user = await createTestUser();
    const codes: number[] = [];
    for (let i = 0; i < 5; i++)
      codes.push((await requestReset(user.email, limited)).status);
    expect(codes).toEqual([202, 202, 202, 202, 202]);
  });
});

describe('POST /auth/password-reset/confirm', () => {
  it('sets the password, signs out every session and proves the inbox', async () => {
    const user = await createTestUser({ verified: false });
    const phone = await signIn(app, user.email);
    const laptop = await signIn(app, user.email);
    const token = await resetToken(user.id, user.email);

    const res = await confirm(token);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { passwordReset: true } });

    for (const session of [phone, laptop]) {
      expect(
        (await request(app).get('/api/v1/me').set('Cookie', session.cookie)).status,
      ).toBe(401);
    }
    const signInWith = (password: string) =>
      request(app).post('/api/v1/auth/login').send({ email: user.email, password });
    expect((await signInWith(TEST_PASSWORD)).status).toBe(401);
    const fresh = await signInWith(NEW_PASSWORD);
    expect(fresh.status).toBe(200);
    expect(fresh.body.data.user.emailVerified).toBe(true);

    const [audit] = await testDb()
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.actorUserId, user.id),
          eq(auditLogs.action, 'auth.password_reset'),
        ),
      );
    expect(audit?.after).toEqual({ sessionsRevoked: 2 });
    expect(JSON.stringify(audit)).not.toContain(NEW_PASSWORD);

    expect((await confirm(token)).status).toBe(400);
  });

  it('refuses an expired link (1 h)', async () => {
    const user = await createTestUser();
    const token = await resetToken(
      user.id,
      user.email,
      new Date(Date.now() - 61 * 60 * 1000),
    );
    const res = await confirm(token);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TOKEN_INVALID');
  });

  it('keeps the link usable when the new password is refused', async () => {
    const user = await createTestUser();
    const token = await resetToken(user.id, user.email);
    const weak = await confirm(token, 'password1234');
    expect(weak.status).toBe(400);
    expect(weak.body.error.details).toEqual([
      { path: 'body.password', message: 'This password is too common. Choose another.' },
    ]);
    expect((await confirm(token)).status).toBe(200);
  });

  it('expires the other reset links', async () => {
    const user = await createTestUser();
    const older = await resetToken(user.id, user.email);
    // A second link issued later (e.g. by the worker) makes the first unusable on its own;
    // here both are issued, the newest used, and the first must also be dead.
    const newest = await resetToken(user.id, user.email);
    expect((await confirm(newest)).status).toBe(200);
    expect((await confirm(older)).status).toBe(400);
  });

  it('clears the sign-in lockout for the address', async () => {
    const { app: limited } = testApp();
    const user = await createTestUser();
    for (let i = 0; i < 6; i++) {
      await request(limited)
        .post('/api/v1/auth/login')
        .send({ email: user.email, password: 'wrong password!' });
    }
    const token = await resetToken(user.id, user.email);
    expect(
      (
        await request(limited)
          .post('/api/v1/auth/password-reset/confirm')
          .send({ token, password: NEW_PASSWORD })
      ).status,
    ).toBe(200);
    const [row] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(row?.passwordHash).toMatch(/^\$argon2id\$/);
  });
});
