import { generateToken, issueEmailToken } from '@231cloud/db/tokens';
import { users } from '@231cloud/db/schema/users';
import { QUEUES, type AuthEmailJob } from '@231cloud/jobs/queues';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  createTestUser,
  signIn,
  testApp,
  testBoss,
  testDb,
  uniqueEmail,
} from './helpers.ts';

const { app } = testApp();

function verify(token: string, target = app) {
  return request(target).post('/api/v1/auth/verify-email').send({ token });
}

async function isVerified(userId: string): Promise<boolean> {
  const [row] = await testDb().select().from(users).where(eq(users.id, userId));
  return row?.emailVerifiedAt !== null;
}

describe('POST /auth/verify-email', () => {
  it('verifies once; the same link then fails', async () => {
    const user = await createTestUser({ verified: false });
    const token = await issueEmailToken(testDb(), {
      userId: user.id,
      purpose: 'verify_email',
      email: user.email,
    });
    const first = await verify(token);
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ data: { emailVerified: true } });
    expect(await isVerified(user.id)).toBe(true);

    const again = await verify(token);
    expect(again.status).toBe(400);
    expect(again.body.error).toMatchObject({
      code: 'TOKEN_INVALID',
      message: 'This link is invalid or has expired. Request a new one.',
    });
  });

  it('refuses an expired link (24 h)', async () => {
    const user = await createTestUser({ verified: false });
    const token = await issueEmailToken(testDb(), {
      userId: user.id,
      purpose: 'verify_email',
      email: user.email,
      now: new Date(Date.now() - 25 * 60 * 60 * 1000),
    });
    expect((await verify(token)).status).toBe(400);
    expect(await isVerified(user.id)).toBe(false);
  });

  it('refuses a password-reset token', async () => {
    const user = await createTestUser({ verified: false });
    const token = await issueEmailToken(testDb(), {
      userId: user.id,
      purpose: 'reset_password',
      email: user.email,
    });
    expect((await verify(token)).status).toBe(400);
  });

  it('refuses a link sent to an address the account no longer uses', async () => {
    const user = await createTestUser({ verified: false });
    const token = await issueEmailToken(testDb(), {
      userId: user.id,
      purpose: 'verify_email',
      email: user.email,
    });
    await testDb()
      .update(users)
      .set({ email: uniqueEmail('moved') })
      .where(eq(users.id, user.id));
    expect((await verify(token)).status).toBe(400);
    expect(await isVerified(user.id)).toBe(false);
  });

  it('only the newest link works', async () => {
    const user = await createTestUser({ verified: false });
    const input = {
      userId: user.id,
      purpose: 'verify_email' as const,
      email: user.email,
    };
    const older = await issueEmailToken(testDb(), input);
    const newer = await issueEmailToken(testDb(), input);
    expect((await verify(older)).status).toBe(400);
    expect((await verify(newer)).status).toBe(200);
  });

  it('refuses malformed tokens with a validation error', async () => {
    const res = await verify('short');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('limits bad links per IP (30 per 15 minutes)', async () => {
    const { app: limited } = testApp();
    for (let i = 0; i < 30; i++)
      expect((await verify(generateToken(), limited)).status).toBe(400);
    const res = await verify(generateToken(), limited);
    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBeDefined();
  });
});

describe('POST /auth/verify-email/resend', () => {
  it('needs a session', async () => {
    expect((await request(app).post('/api/v1/auth/verify-email/resend')).status).toBe(
      401,
    );
  });

  it('says so when the address is already verified', async () => {
    const user = await createTestUser();
    const { cookie, csrfToken } = await signIn(app, user.email);
    const res = await request(app)
      .post('/api/v1/auth/verify-email/resend')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrfToken);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { emailVerified: true } });
  });

  it('queues a new email, then limits to 5 an hour', async () => {
    const { app: limited } = testApp();
    const user = await createTestUser({ verified: false });
    const { cookie, csrfToken } = await signIn(limited, user.email);
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await request(limited)
        .post('/api/v1/auth/verify-email/resend')
        .set('Cookie', cookie)
        .set('X-CSRF-Token', csrfToken);
      codes.push(res.status);
    }
    expect(codes).toEqual([202, 202, 202, 202, 202, 429]);
    const jobs = await (
      await testBoss()
    ).findJobs<AuthEmailJob>(QUEUES.authEmail, {
      data: { kind: 'verify_email', userId: user.id },
    });
    // Throttled to one email a minute however often the button is pressed.
    expect(jobs).toHaveLength(1);
  });
});
