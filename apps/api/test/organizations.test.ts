import { MAX_OWNED_TEAM_ORGANIZATIONS } from '@231cloud/contracts/organizations';
import { auditLogs } from '@231cloud/db/schema/audit-logs';
import { and, asc, eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  addTestMember,
  createTestOrganization,
  createTestUser,
  signIn,
  testApp,
  testDb,
  uniqueEmail,
  type SignedIn,
} from './helpers.ts';

const { app } = testApp();

async function newUser(options: { verified?: boolean; name?: string } = {}) {
  const email = uniqueEmail('org');
  const user = await createTestUser({ email, ...options });
  return { user, session: await signIn(app, email) };
}

const create = (who: SignedIn, body: object) =>
  request(app)
    .post('/api/v1/organizations')
    .set('Cookie', who.cookie)
    .set('X-CSRF-Token', who.csrfToken)
    .send(body);

const auditFor = (organizationId: string) =>
  testDb()
    .select({
      action: auditLogs.action,
      actorUserId: auditLogs.actorUserId,
      organizationId: auditLogs.organizationId,
      before: auditLogs.before,
      after: auditLogs.after,
    })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.targetType, 'organization'),
        eq(auditLogs.targetId, organizationId),
      ),
    )
    .orderBy(asc(auditLogs.occurredAt));

describe('GET /organizations', () => {
  it('lists your organizations with your role, personal first', async () => {
    const { user, session } = await newUser({ name: 'Sample: Zoe' });
    const team = await createTestOrganization(user.id, 'Sample: Alpha Team');
    const other = await newUser();
    const foreign = await createTestOrganization(other.user.id, 'Sample: Not Yours');

    const res = await request(app)
      .get('/api/v1/organizations')
      .set('Cookie', session.cookie);
    expect(res.status).toBe(200);
    expect(
      res.body.data.map((o: { name: string; kind: string; role: string }) => o),
    ).toEqual([
      expect.objectContaining({ name: 'Sample: Zoe', kind: 'personal', role: 'owner' }),
      expect.objectContaining({ id: team, name: 'Sample: Alpha Team', kind: 'team' }),
    ]);
    expect(res.body.data.map((o: { id: string }) => o.id)).not.toContain(foreign);
    expect(res.body.meta).toEqual({ page: 1, pageSize: 20, total: 2 });
  });

  it('pages the list', async () => {
    const { user, session } = await newUser();
    await createTestOrganization(user.id, 'Sample: B');
    const res = await request(app)
      .get('/api/v1/organizations?page=2&pageSize=1')
      .set('Cookie', session.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Sample: B');
    expect(res.body.meta).toEqual({ page: 2, pageSize: 1, total: 2 });
  });

  it('needs a session', async () => {
    expect((await request(app).get('/api/v1/organizations')).status).toBe(401);
  });
});

describe('POST /organizations', () => {
  it('creates a team organization you own, with an audit entry', async () => {
    const { user, session } = await newUser();
    const res = await create(session, { name: '  Sample: Paynesville Choir  ' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      name: 'Sample: Paynesville Choir',
      kind: 'team',
      status: 'active',
      role: 'owner',
    });
    const id = res.body.data.id as string;
    expect(await auditFor(id)).toEqual([
      {
        action: 'organization.created',
        actorUserId: user.id,
        organizationId: id,
        before: null,
        after: { name: 'Sample: Paynesville Choir', kind: 'team' },
      },
    ]);
    const read = await request(app)
      .get(`/api/v1/organizations/${id}`)
      .set('Cookie', session.cookie);
    expect(read.status).toBe(200);
    expect(read.body.data.id).toBe(id);
  });

  it('needs a confirmed email', async () => {
    const { session } = await newUser({ verified: false });
    const res = await create(session, { name: 'Sample: Too Early' });
    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe(
      'Confirm your email before creating an organization.',
    );
  });

  it('validates the name and refuses unknown fields', async () => {
    const { session } = await newUser();
    expect((await create(session, { name: '   ' })).status).toBe(400);
    expect((await create(session, { name: 'x'.repeat(101) })).status).toBe(400);
    expect((await create(session, { name: 'Sample: X', kind: 'personal' })).status).toBe(
      400,
    );
  });

  it(`limits you to ${MAX_OWNED_TEAM_ORGANIZATIONS} owned team organizations and 10 attempts an hour`, async () => {
    const { session } = await newUser();
    for (let i = 0; i < MAX_OWNED_TEAM_ORGANIZATIONS; i++) {
      expect((await create(session, { name: `Sample: Team ${i}` })).status).toBe(201);
    }
    for (let i = MAX_OWNED_TEAM_ORGANIZATIONS; i < 10; i++) {
      const res = await create(session, { name: `Sample: Team ${i}` });
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe(
        `You can own up to ${MAX_OWNED_TEAM_ORGANIZATIONS} team organizations.`,
      );
    }
    const limited = await create(session, { name: 'Sample: One Too Many' });
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBeDefined();
  });

  it('needs the CSRF token', async () => {
    const { session } = await newUser();
    const res = await request(app)
      .post('/api/v1/organizations')
      .set('Cookie', session.cookie)
      .send({ name: 'Sample: No Token' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_FAILED');
  });
});

describe('PATCH /organizations/:orgId', () => {
  it('renames it and records before and after', async () => {
    const { user, session } = await newUser();
    const id = await createTestOrganization(user.id, 'Sample: Old Name');
    const res = await request(app)
      .patch(`/api/v1/organizations/${id}`)
      .set('Cookie', session.cookie)
      .set('X-CSRF-Token', session.csrfToken)
      .send({ name: 'Sample: New Name' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id, name: 'Sample: New Name', role: 'owner' });
    expect(await auditFor(id)).toEqual([
      {
        action: 'organization.updated',
        actorUserId: user.id,
        organizationId: id,
        before: { name: 'Sample: Old Name' },
        after: { name: 'Sample: New Name' },
      },
    ]);
  });

  it('renames a personal organization too', async () => {
    const { session } = await newUser();
    const list = await request(app)
      .get('/api/v1/organizations')
      .set('Cookie', session.cookie);
    const personal = list.body.data[0].id as string;
    const res = await request(app)
      .patch(`/api/v1/organizations/${personal}`)
      .set('Cookie', session.cookie)
      .set('X-CSRF-Token', session.csrfToken)
      .send({ name: 'Sample: My Sites' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ kind: 'personal', name: 'Sample: My Sites' });
  });

  it('validates the body after the membership check', async () => {
    const { user, session } = await newUser();
    const id = await createTestOrganization(user.id);
    const res = await request(app)
      .patch(`/api/v1/organizations/${id}`)
      .set('Cookie', session.cookie)
      .set('X-CSRF-Token', session.csrfToken)
      .send({ name: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('GET /organizations/:orgId/members', () => {
  it('lists members with name, email and role, owners first', async () => {
    const owner = await newUser({ name: 'Sample: Owner' });
    const editor = await newUser({ name: 'Sample: Editor' });
    const id = await createTestOrganization(owner.user.id);
    await addTestMember(id, editor.user.id, 'editor');

    const res = await request(app)
      .get(`/api/v1/organizations/${id}/members`)
      .set('Cookie', editor.session.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      expect.objectContaining({
        role: 'owner',
        user: { id: owner.user.id, name: 'Sample: Owner', email: owner.user.email },
      }),
      expect.objectContaining({
        role: 'editor',
        user: { id: editor.user.id, name: 'Sample: Editor', email: editor.user.email },
      }),
    ]);
    expect(res.body.meta.total).toBe(2);
    expect(Object.keys(res.body.data[0].user).sort()).toEqual(['email', 'id', 'name']);
  });

  it('shows each member their own role', async () => {
    const owner = await newUser();
    const editor = await newUser();
    const id = await createTestOrganization(owner.user.id);
    await addTestMember(id, editor.user.id, 'editor');
    const res = await request(app)
      .get(`/api/v1/organizations/${id}`)
      .set('Cookie', editor.session.cookie);
    expect(res.body.data.role).toBe('editor');
  });
});
