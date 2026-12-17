import { auditLogs } from '@231cloud/db/schema/audit-logs';
import { memberships } from '@231cloud/db/schema/memberships';
import { organizations } from '@231cloud/db/schema/organizations';
import { users } from '@231cloud/db/schema/users';
import { QUEUES, type AuthEmailJob } from '@231cloud/jobs/queues';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { testApp, testBoss, testDb, TEST_PASSWORD, uniqueEmail } from './helpers.ts';

const { app } = testApp();

async function emailJobs(userId: string, kind: AuthEmailJob['kind']) {
  return (await testBoss()).findJobs<AuthEmailJob>(QUEUES.authEmail, {
    data: { kind, userId },
  });
}

function register(body: object, target = app) {
  return request(target).post('/api/v1/auth/register').send(body);
}

describe('POST /auth/register', () => {
  it('creates the user, personal organization, owner membership, audit entry and verification email', async () => {
    const email = uniqueEmail('new');
    const res = await register({ name: 'Mamie Kollie', email, password: TEST_PASSWORD });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ data: { status: 'check_email' } });
    expect(res.headers['set-cookie']).toBeUndefined();

    const db = testDb();
    const [user] = await db.select().from(users).where(eq(users.email, email));
    expect(user).toMatchObject({
      name: 'Mamie Kollie',
      emailVerifiedAt: null,
      status: 'active',
    });
    expect(user?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.personalOwnerUserId, user?.id ?? ''));
    expect(org).toMatchObject({ name: 'Mamie Kollie', kind: 'personal' });
    const [membership] = await db
      .select()
      .from(memberships)
      .where(eq(memberships.userId, user?.id ?? ''));
    expect(membership).toMatchObject({ organizationId: org?.id, role: 'owner' });
    const audit = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.actorUserId, user?.id ?? ''));
    expect(audit.map((a) => a.action)).toEqual(['auth.registered']);
    expect(await emailJobs(user?.id ?? '', 'verify_email')).toHaveLength(1);
  });

  it('answers an existing email exactly like a new one, creates nothing and warns the owner', async () => {
    const email = uniqueEmail('taken');
    const first = await register({ name: 'First Owner', email, password: TEST_PASSWORD });
    const second = await register({
      name: 'Someone Else',
      email: email.toUpperCase(),
      password: 'another long password',
    });
    expect(second.status).toBe(first.status);
    expect(second.body).toEqual(first.body);

    const rows = await testDb().select().from(users).where(eq(users.email, email));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe('First Owner');
    expect(await emailJobs(rows[0]?.id ?? '', 'account_exists')).toHaveLength(1);
  });

  it.each([
    ['too short', { password: 'short' }, 'body.password'],
    ['too long', { password: 'x'.repeat(129) }, 'body.password'],
    ['common', { password: 'iloveyou123' }, 'body.password'],
    [
      'the email',
      { password: 'SAME@example.com', email: 'same@example.com' },
      'body.password',
    ],
    ['an invalid email', { email: 'not-an-email' }, 'body.email'],
    ['an empty name', { name: '   ' }, 'body.name'],
  ])('refuses a password or field that is %s', async (_label, override, path) => {
    const res = await register({
      name: 'Valid Name',
      email: uniqueEmail(),
      password: TEST_PASSWORD,
      ...override,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain(path);
  });

  it('refuses extra fields such as platformRole (no mass assignment)', async () => {
    const res = await register({
      name: 'Sneaky',
      email: uniqueEmail(),
      password: TEST_PASSWORD,
      platformRole: 'admin',
    });
    expect(res.status).toBe(400);
  });

  it('limits registrations per email address', async () => {
    const { app: limited } = testApp();
    const email = uniqueEmail('flood');
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) {
      codes.push(
        (await register({ name: 'Flood', email, password: TEST_PASSWORD }, limited))
          .status,
      );
    }
    expect(codes).toEqual([202, 202, 202, 202, 202, 429]);
  });

  it('refuses cross-site requests (Origin check)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .set('Origin', 'https://evil.example')
      .send({ name: 'Victim', email: uniqueEmail(), password: TEST_PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_FAILED');
  });
});
