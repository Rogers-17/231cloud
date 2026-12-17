import { sessions } from '@231cloud/db/schema/sessions';
import { users } from '@231cloud/db/schema/users';
import { hash } from '@node-rs/argon2';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE } from '../src/auth/cookies.ts';
import {
  createTestUser,
  sessionCookieFrom,
  signIn,
  testApp,
  testDb,
  TEST_PASSWORD,
  uniqueEmail,
} from './helpers.ts';

const { app } = testApp();

function login(email: string, password: string, target = app) {
  return request(target).post('/api/v1/auth/login').send({ email, password });
}

describe('POST /auth/login', () => {
  it('sets a __Host- session cookie and returns Me with a CSRF token', async () => {
    const user = await createTestUser();
    const res = await login(user.email, TEST_PASSWORD);
    expect(res.status).toBe(200);
    const setCookie = (res.headers['set-cookie'] as unknown as string[])[0] ?? '';
    expect(setCookie).toMatch(new RegExp(`^${SESSION_COOKIE}=[A-Za-z0-9_-]{43};`));
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/');
    expect(setCookie).toMatch(/Max-Age=2592000/);
    expect(setCookie).not.toMatch(/Domain=/i);
    expect(res.body.data).toMatchObject({
      user: {
        id: user.id,
        email: user.email,
        emailVerified: true,
        timeZone: 'Africa/Monrovia',
      },
      csrfToken: expect.any(String),
      personalOrganizationId: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toContain('argon2');
    const [row] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(row?.lastSignInAt).not.toBeNull();
  });

  it('stores only the SHA-256 of the cookie token', async () => {
    const user = await createTestUser();
    const res = await login(user.email, TEST_PASSWORD);
    const token = sessionCookieFrom(res).split('=')[1] ?? '';
    const rows = await testDb()
      .select()
      .from(sessions)
      .where(eq(sessions.userId, user.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.tokenHash.length).toBe(32);
    expect(rows[0]?.tokenHash.toString('base64url')).not.toBe(token);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const user = await createTestUser();
    const wrong = await login(user.email, 'not the right password');
    const unknown = await login(uniqueEmail('nobody'), 'not the right password');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    const strip = (body: { error: { requestId: string } }) => ({
      ...body.error,
      requestId: '',
    });
    expect(strip(wrong.body)).toEqual(strip(unknown.body));
    expect(wrong.body.error.message).toBe('Email or password is wrong.');
  });

  it('lets unverified users sign in (they can draft, not publish)', async () => {
    const user = await createTestUser({ verified: false });
    const res = await login(user.email, TEST_PASSWORD);
    expect(res.status).toBe(200);
    expect(res.body.data.user.emailVerified).toBe(false);
  });

  it('tells suspended users only after the correct password', async () => {
    const user = await createTestUser();
    await testDb()
      .update(users)
      .set({ status: 'suspended' })
      .where(eq(users.id, user.id));
    expect((await login(user.email, 'wrong password here')).status).toBe(401);
    const right = await login(user.email, TEST_PASSWORD);
    expect(right.status).toBe(403);
    expect(right.body.error.message).toBe('This account is suspended. Contact support.');
  });

  it('never accepts the unusable seed hash', async () => {
    const user = await createTestUser();
    await testDb()
      .update(users)
      .set({ passwordHash: '!no-password-set' })
      .where(eq(users.id, user.id));
    expect((await login(user.email, '!no-password-set')).status).toBe(401);
  });

  it('rotates the session: signing in again revokes the old one', async () => {
    const user = await createTestUser();
    const first = await signIn(app, user.email);
    const second = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', first.cookie)
      .send({ email: user.email, password: TEST_PASSWORD });
    expect(second.status).toBe(200);
    expect(
      (await request(app).get('/api/v1/me').set('Cookie', first.cookie)).status,
    ).toBe(401);
    const fresh = sessionCookieFrom(second);
    expect((await request(app).get('/api/v1/me').set('Cookie', fresh)).status).toBe(200);
  });

  it('blocks an email + IP after 5 failures for 15 minutes; other addresses still work', async () => {
    const { app: limited } = testApp();
    const user = await createTestUser();
    const codes: number[] = [];
    for (let i = 0; i < 6; i++)
      codes.push((await login(user.email, 'wrong password!', limited)).status);
    expect(codes).toEqual([401, 401, 401, 401, 401, 429]);
    const blocked = await login(user.email, TEST_PASSWORD, limited);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.message).toBe(
      'Too many attempts. Try again in 15 minutes.',
    );
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(800);
    const other = await createTestUser();
    expect((await login(other.email, TEST_PASSWORD, limited)).status).toBe(200);
  });

  it('clears the failure count after a correct password', async () => {
    const { app: limited } = testApp();
    const user = await createTestUser();
    for (let i = 0; i < 4; i++) await login(user.email, 'wrong password!', limited);
    expect((await login(user.email, TEST_PASSWORD, limited)).status).toBe(200);
    const codes: number[] = [];
    for (let i = 0; i < 4; i++)
      codes.push((await login(user.email, 'wrong password!', limited)).status);
    expect(codes).toEqual([401, 401, 401, 401]);
  });

  it('upgrades a hash made with older parameters', async () => {
    const user = await createTestUser();
    const old = await hash(TEST_PASSWORD, {
      memoryCost: 8192,
      timeCost: 1,
      parallelism: 1,
    });
    await testDb().update(users).set({ passwordHash: old }).where(eq(users.id, user.id));
    expect((await login(user.email, TEST_PASSWORD)).status).toBe(200);
    const [row] = await testDb().select().from(users).where(eq(users.id, user.id));
    expect(row?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  });
});

describe('POST /auth/logout', () => {
  it('revokes the session and clears the cookie', async () => {
    const user = await createTestUser();
    const session = await signIn(app, user.email);
    const res = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', session.cookie)
      .set('X-CSRF-Token', session.csrfToken);
    expect(res.status).toBe(204);
    expect((res.headers['set-cookie'] as unknown as string[])[0]).toMatch(/Max-Age=0/);
    expect(
      (await request(app).get('/api/v1/me').set('Cookie', session.cookie)).status,
    ).toBe(401);
  });

  it('needs the CSRF token when signed in (no forced sign-out from other sites)', async () => {
    const user = await createTestUser();
    const session = await signIn(app, user.email);
    const res = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', session.cookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_FAILED');
  });

  it('is fine without a session', async () => {
    expect((await request(app).post('/api/v1/auth/logout')).status).toBe(204);
  });
});
