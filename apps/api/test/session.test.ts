import { sessions } from '@231cloud/db/schema/sessions';
import { users } from '@231cloud/db/schema/users';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE } from '../src/auth/cookies.ts';
import { createTestUser, signIn, testApp, testDb } from './helpers.ts';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** An app whose clock the test moves. */
function appWithClock(start = Date.now()) {
  let now = start;
  const { app } = testApp({ now: () => new Date(now) });
  return { app, advance: (ms: number) => (now += ms) };
}

async function sessionRow(userId: string) {
  const [row] = await testDb().select().from(sessions).where(eq(sessions.userId, userId));
  return row;
}

describe('sessions', () => {
  it('answers 401 without a cookie or with a tampered one', async () => {
    const { app } = testApp();
    const user = await createTestUser();
    const { cookie } = await signIn(app, user.email);
    expect((await request(app).get('/api/v1/me')).status).toBe(401);
    const tampered = `${cookie.slice(0, -1)}${cookie.endsWith('A') ? 'B' : 'A'}`;
    const res = await request(app).get('/api/v1/me').set('Cookie', tampered);
    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHENTICATED',
      message: 'Sign in to continue.',
    });
    expect((res.headers['set-cookie'] as unknown as string[])[0]).toMatch(
      new RegExp(`^${SESSION_COOKIE}=;.*Max-Age=0`),
    );
  });

  it('ends after 14 days without use', async () => {
    const clock = appWithClock();
    const user = await createTestUser();
    const { cookie } = await signIn(clock.app, user.email);
    clock.advance(13 * DAY);
    expect(
      (await request(clock.app).get('/api/v1/me').set('Cookie', cookie)).status,
    ).toBe(200);
    clock.advance(14 * DAY + HOUR);
    expect(
      (await request(clock.app).get('/api/v1/me').set('Cookie', cookie)).status,
    ).toBe(401);
  });

  it('slides the idle expiry, writing at most once an hour', async () => {
    const start = Date.now();
    const clock = appWithClock(start);
    const user = await createTestUser();
    const { cookie } = await signIn(clock.app, user.email);
    const initial = await sessionRow(user.id);

    clock.advance(30 * 60 * 1000);
    await request(clock.app).get('/api/v1/me').set('Cookie', cookie);
    expect((await sessionRow(user.id))?.lastSeenAt).toEqual(initial?.lastSeenAt);

    clock.advance(31 * 60 * 1000);
    await request(clock.app).get('/api/v1/me').set('Cookie', cookie);
    const touched = await sessionRow(user.id);
    expect(touched?.lastSeenAt.getTime()).toBe(start + 61 * 60 * 1000);
    expect(touched?.expiresAt.getTime()).toBe(start + 61 * 60 * 1000 + 14 * DAY);
  });

  it('ends after 30 days even when used every day', async () => {
    const clock = appWithClock();
    const user = await createTestUser();
    const { cookie } = await signIn(clock.app, user.email);
    for (let day = 0; day < 29; day++) {
      clock.advance(DAY);
      expect(
        (await request(clock.app).get('/api/v1/me').set('Cookie', cookie)).status,
      ).toBe(200);
    }
    clock.advance(DAY + 60 * 1000);
    expect(
      (await request(clock.app).get('/api/v1/me').set('Cookie', cookie)).status,
    ).toBe(401);
  });

  it('stops working at once when the account is suspended', async () => {
    const { app } = testApp();
    const user = await createTestUser();
    const { cookie } = await signIn(app, user.email);
    await testDb()
      .update(users)
      .set({ status: 'suspended' })
      .where(eq(users.id, user.id));
    expect((await request(app).get('/api/v1/me').set('Cookie', cookie)).status).toBe(401);
  });
});

describe('CSRF protection', () => {
  const { app } = testApp();

  async function signedIn() {
    const user = await createTestUser();
    return signIn(app, user.email);
  }

  it('needs no token for GET', async () => {
    const { cookie } = await signedIn();
    expect((await request(app).get('/api/v1/me').set('Cookie', cookie)).status).toBe(200);
  });

  it('refuses a signed-in change without the token', async () => {
    const { cookie } = await signedIn();
    const res = await request(app)
      .patch('/api/v1/me')
      .set('Cookie', cookie)
      .send({ name: 'X' });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({
      code: 'CSRF_FAILED',
      message: 'Refresh the page and try again.',
    });
  });

  it("refuses another session's token", async () => {
    const mine = await signedIn();
    const theirs = await signedIn();
    const res = await request(app)
      .patch('/api/v1/me')
      .set('Cookie', mine.cookie)
      .set('X-CSRF-Token', theirs.csrfToken)
      .send({ name: 'X' });
    expect(res.status).toBe(403);
  });

  it.each([
    ['a foreign Origin', { Origin: 'https://evil.example' }],
    ['Sec-Fetch-Site: cross-site', { 'Sec-Fetch-Site': 'cross-site' }],
  ])('refuses %s even with a valid token', async (_label, headers) => {
    const { cookie, csrfToken } = await signedIn();
    const res = await request(app)
      .patch('/api/v1/me')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrfToken)
      .set(headers)
      .send({ name: 'X' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_FAILED');
  });

  it('accepts the app origin with the right token', async () => {
    const { cookie, csrfToken } = await signedIn();
    const res = await request(app)
      .patch('/api/v1/me')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', csrfToken)
      .set('Origin', 'http://localhost:3000')
      .set('Sec-Fetch-Site', 'same-origin')
      .send({ name: 'Same Origin' });
    expect(res.status).toBe(200);
  });

  it('answers 401 (not 403) to a change without any session', async () => {
    const res = await request(app).patch('/api/v1/me').send({ name: 'X' });
    expect(res.status).toBe(401);
  });
});
