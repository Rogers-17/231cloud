import { auditLogs } from '@231cloud/db/schema/audit-logs';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestUser, signIn, testApp, testDb, type SignedIn } from './helpers.ts';

const { app } = testApp();

function patchMe(session: SignedIn, body: object) {
  return request(app)
    .patch('/api/v1/me')
    .set('Cookie', session.cookie)
    .set('X-CSRF-Token', session.csrfToken)
    .send(body);
}

function del(session: SignedIn, path: string) {
  return request(app)
    .delete(`/api/v1${path}`)
    .set('Cookie', session.cookie)
    .set('X-CSRF-Token', session.csrfToken);
}

describe('GET /me', () => {
  it('needs a session', async () => {
    const res = await request(app).get('/api/v1/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns the user, personal organization and CSRF token, never the hash', async () => {
    const user = await createTestUser({ name: 'Sample: Kollie Cookshop' });
    const session = await signIn(app, user.email);
    const res = await request(app).get('/api/v1/me').set('Cookie', session.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      user: {
        id: user.id,
        email: user.email,
        name: 'Sample: Kollie Cookshop',
        phone: null,
        timeZone: 'Africa/Monrovia',
        emailVerified: true,
        createdAt: user.createdAt.toISOString(),
      },
      personalOrganizationId: expect.any(String),
      csrfToken: session.csrfToken,
    });
  });
});

describe('PATCH /me', () => {
  it('updates name, phone (normalised to +231) and time zone, and audits only those fields', async () => {
    const user = await createTestUser();
    const session = await signIn(app, user.email);
    const res = await patchMe(session, {
      name: 'Mamie Kollie',
      phone: '0770 123 456',
      timeZone: 'Africa/Accra',
    });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({
      name: 'Mamie Kollie',
      phone: '+231770123456',
      timeZone: 'Africa/Accra',
    });
    const [audit] = await testDb()
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.actorUserId, user.id),
          eq(auditLogs.action, 'user.profile_updated'),
        ),
      );
    expect(audit?.before).toEqual({
      name: 'Sample: Test User',
      phoneE164: null,
      timeZone: 'Africa/Monrovia',
    });
    expect(audit?.after).toEqual({
      name: 'Mamie Kollie',
      phoneE164: '+231770123456',
      timeZone: 'Africa/Accra',
    });
  });

  it('removes the phone with null', async () => {
    const user = await createTestUser();
    const session = await signIn(app, user.email);
    await patchMe(session, { phone: '+1 202 555 0143' });
    const res = await patchMe(session, { phone: null });
    expect(res.body.data.user.phone).toBeNull();
  });

  it.each([
    ['a bad phone', { phone: '12345' }, 'body.phone'],
    ['an unknown time zone', { timeZone: 'Mars/Olympus' }, 'body.timeZone'],
    ['an empty name', { name: '' }, 'body.name'],
    ['no fields', {}, 'body'],
    ['a field it does not own', { email: 'new@example.com' }, 'body'],
  ])('refuses %s', async (_label, body, path) => {
    const user = await createTestUser();
    const session = await signIn(app, user.email);
    const res = await patchMe(session, body);
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain(path);
  });
});

describe('sessions list', () => {
  it('lists live sessions and marks the current one', async () => {
    const user = await createTestUser();
    const phone = await signIn(app, user.email);
    await signIn(app, user.email);
    const res = await request(app).get('/api/v1/me/sessions').set('Cookie', phone.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
  });

  it('signs out one session; the cookie of that session stops working', async () => {
    const user = await createTestUser();
    const phone = await signIn(app, user.email);
    const laptop = await signIn(app, user.email);
    const list = await request(app)
      .get('/api/v1/me/sessions')
      .set('Cookie', phone.cookie);
    const other = list.body.data.find((s: { current: boolean }) => !s.current);
    expect((await del(phone, `/me/sessions/${other.id}`)).status).toBe(204);
    expect(
      (await request(app).get('/api/v1/me').set('Cookie', laptop.cookie)).status,
    ).toBe(401);
    expect(
      (await request(app).get('/api/v1/me').set('Cookie', phone.cookie)).status,
    ).toBe(200);
  });

  it("answers 404 for another user's session and leaves it alone (cross-user)", async () => {
    const mine = await signIn(app, (await createTestUser()).email);
    const theirs = await signIn(app, (await createTestUser()).email);
    const list = await request(app)
      .get('/api/v1/me/sessions')
      .set('Cookie', theirs.cookie);
    const theirId = list.body.data[0].id as string;
    const res = await del(mine, `/me/sessions/${theirId}`);
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Session not found.');
    expect(
      (await request(app).get('/api/v1/me').set('Cookie', theirs.cookie)).status,
    ).toBe(200);
  });

  it('signs out every other session and keeps this one', async () => {
    const user = await createTestUser();
    const sessions = [];
    for (let i = 0; i < 3; i++) sessions.push(await signIn(app, user.email));
    const [current, ...others] = sessions as [SignedIn, ...SignedIn[]];
    expect((await del(current, '/me/sessions')).status).toBe(204);
    for (const other of others) {
      expect(
        (await request(app).get('/api/v1/me').set('Cookie', other.cookie)).status,
      ).toBe(401);
    }
    const list = await request(app)
      .get('/api/v1/me/sessions')
      .set('Cookie', current.cookie);
    expect(list.body.data).toHaveLength(1);
  });

  it('refuses a malformed session id', async () => {
    const session = await signIn(app, (await createTestUser()).email);
    expect((await del(session, '/me/sessions/not-a-uuid')).status).toBe(400);
  });
});
