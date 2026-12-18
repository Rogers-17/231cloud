import { randomUUID } from 'node:crypto';
import { MAX_PROJECTS_PER_ORGANIZATION } from '@231cloud/contracts/projects';
import { auditLogs } from '@231cloud/db/schema/audit-logs';
import { projects } from '@231cloud/db/schema/projects';
import { slugReservations } from '@231cloud/db/schema/slug-reservations';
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

const { app } = testApp({ sitesDomain: 'site.example.test' });

async function newOwner(options: { verified?: boolean } = {}) {
  const email = uniqueEmail('projects');
  const user = await createTestUser({ email, ...options });
  const organizationId = await createTestOrganization(user.id, 'Sample: Project Team');
  return { user, organizationId, session: await signIn(app, email) };
}

/** A slug nobody else in the test run uses. */
const freshSlug = (prefix = 'site') => `${prefix}-${randomUUID().slice(0, 8)}`;

const create = (who: SignedIn, organizationId: string, body: object) =>
  request(app)
    .post(`/api/v1/organizations/${organizationId}/projects`)
    .set('Cookie', who.cookie)
    .set('X-CSRF-Token', who.csrfToken)
    .send(body);

const check = (who: SignedIn, organizationId: string, slug: string) =>
  request(app)
    .get(`/api/v1/organizations/${organizationId}/project-slugs/availability`)
    .query({ slug })
    .set('Cookie', who.cookie);

const remove = (who: SignedIn, projectId: string) =>
  request(app)
    .delete(`/api/v1/projects/${projectId}`)
    .set('Cookie', who.cookie)
    .set('X-CSRF-Token', who.csrfToken);

const auditFor = (projectId: string) =>
  testDb()
    .select({
      action: auditLogs.action,
      actorUserId: auditLogs.actorUserId,
      organizationId: auditLogs.organizationId,
      before: auditLogs.before,
      after: auditLogs.after,
    })
    .from(auditLogs)
    .where(and(eq(auditLogs.targetType, 'project'), eq(auditLogs.targetId, projectId)))
    .orderBy(asc(auditLogs.occurredAt));

async function insertProjects(organizationId: string, n: number) {
  for (let i = 0; i < n; i += 1) {
    await testDb()
      .insert(projects)
      .values({ organizationId, name: `Sample: Filler ${i}`, slug: freshSlug('filler') });
  }
}

describe('POST /organizations/:orgId/projects', () => {
  it('creates a draft with its address and records it in the audit log', async () => {
    const { user, organizationId, session } = await newOwner();
    const slug = freshSlug('kollies');
    const res = await create(session, organizationId, {
      name: "  Sample: Kollie's Cookshop ",
      slug: `  ${slug.toUpperCase()} `,
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      organizationId,
      name: "Sample: Kollie's Cookshop",
      slug,
      url: `https://${slug}.site.example.test`,
      status: 'draft',
    });
    expect(await auditFor(res.body.data.id)).toEqual([
      {
        action: 'project.created',
        actorUserId: user.id,
        organizationId,
        before: null,
        after: { name: "Sample: Kollie's Cookshop", slug },
      },
    ]);
  });

  it('lets someone whose email is not confirmed yet create a draft', async () => {
    const { organizationId, session } = await newOwner({ verified: false });
    const res = await create(session, organizationId, {
      name: 'Sample: Unconfirmed',
      slug: freshSlug(),
    });
    expect(res.status).toBe(201);
  });

  it.each([
    ['too short', 'ab'],
    ['too long', 'a'.repeat(41)],
    ['starts with a hyphen', '-abc'],
    ['ends with a hyphen', 'abc-'],
    ['double hyphen', 'my--site'],
    ['punycode', 'xn--abc'],
    ['space', 'my site'],
    ['underscore', 'my_site'],
    ['accent', 'café'],
    ['dot', 'my.site'],
  ])('refuses an address that is %s', async (_label, slug) => {
    const { organizationId, session } = await newOwner();
    const res = await create(session, organizationId, { name: 'Sample: Bad', slug });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details).toEqual([
      {
        path: 'body.slug',
        message: '3–40 lowercase letters, numbers or single hyphens.',
      },
    ]);
  });

  it('refuses a missing or too long name and unknown fields', async () => {
    const { organizationId, session } = await newOwner();
    for (const body of [
      { slug: freshSlug() },
      { name: '   ', slug: freshSlug() },
      { name: 'x'.repeat(61), slug: freshSlug() },
      { name: 'Sample: Extra', slug: freshSlug(), status: 'published' },
    ]) {
      const res = await create(session, organizationId, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
  });

  it.each(['admin', 'www', '231cloud', 'bank', 'verify', 'settings'])(
    'refuses the reserved address %s',
    async (slug) => {
      const { organizationId, session } = await newOwner();
      const res = await create(session, organizationId, { name: 'Sample: R', slug });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({
        code: 'SLUG_UNAVAILABLE',
        message: 'That address is reserved. Try another.',
        details: [
          { path: 'body.slug', message: 'That address is reserved. Try another.' },
        ],
      });
    },
  );

  it("refuses another organization's address without saying whose it is", async () => {
    const first = await newOwner();
    const second = await newOwner();
    const slug = freshSlug('taken');
    expect(
      (await create(first.session, first.organizationId, { name: 'Sample: A', slug }))
        .status,
    ).toBe(201);
    const res = await create(second.session, second.organizationId, {
      name: 'Sample: B',
      slug,
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'SLUG_UNAVAILABLE',
      message: 'That address is taken. Try another.',
    });
    expect(JSON.stringify(res.body)).not.toContain('Project Team');
  });

  it('gives one of two simultaneous requests for the same address a 409', async () => {
    const first = await newOwner();
    const second = await newOwner();
    const slug = freshSlug('race');
    const results = await Promise.all([
      create(first.session, first.organizationId, { name: 'Sample: A', slug }),
      create(second.session, second.organizationId, { name: 'Sample: B', slug }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const loser = results.find((r) => r.status === 409);
    expect(loser?.body.error.code).toBe('SLUG_UNAVAILABLE');
  });

  it(`stops at ${MAX_PROJECTS_PER_ORGANIZATION} projects per organization`, async () => {
    const { organizationId, session } = await newOwner();
    await insertProjects(organizationId, MAX_PROJECTS_PER_ORGANIZATION);
    const res = await create(session, organizationId, {
      name: 'Sample: One Too Many',
      slug: freshSlug(),
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'PROJECT_LIMIT_REACHED',
      message: `This organization has ${MAX_PROJECTS_PER_ORGANIZATION} projects, the most allowed for now. Delete one to make room.`,
    });
  });

  it('lets only one of two parallel requests take the last place', async () => {
    const { organizationId, session } = await newOwner();
    await insertProjects(organizationId, MAX_PROJECTS_PER_ORGANIZATION - 1);
    const results = await Promise.all([
      create(session, organizationId, { name: 'Sample: P1', slug: freshSlug() }),
      create(session, organizationId, { name: 'Sample: P2', slug: freshSlug() }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('lets an editor create', async () => {
    const owner = await newOwner();
    const email = uniqueEmail('editor');
    const editor = await createTestUser({ email });
    await addTestMember(owner.organizationId, editor.id, 'editor');
    const res = await create(await signIn(app, email), owner.organizationId, {
      name: 'Sample: By Editor',
      slug: freshSlug(),
    });
    expect(res.status).toBe(201);
  });
});

describe('GET /organizations/:orgId/projects and GET /projects/:projectId', () => {
  it('lists only this organization, newest first, and reads one project', async () => {
    const { organizationId, session } = await newOwner();
    const other = await newOwner();
    const older = await create(session, organizationId, {
      name: 'Sample: Older',
      slug: freshSlug(),
    });
    const newer = await create(session, organizationId, {
      name: 'Sample: Newer',
      slug: freshSlug(),
    });
    await create(other.session, other.organizationId, {
      name: 'Sample: Not Yours',
      slug: freshSlug(),
    });

    const list = await request(app)
      .get(`/api/v1/organizations/${organizationId}/projects`)
      .set('Cookie', session.cookie);
    expect(list.status).toBe(200);
    expect(list.body.data.map((p: { name: string }) => p.name)).toEqual([
      'Sample: Newer',
      'Sample: Older',
    ]);
    expect(list.body.meta).toEqual({ page: 1, pageSize: 20, total: 2 });

    const one = await request(app)
      .get(`/api/v1/projects/${older.body.data.id}`)
      .set('Cookie', session.cookie);
    expect(one.status).toBe(200);
    expect(one.body.data).toEqual(older.body.data);
    expect(newer.body.data.id).not.toBe(older.body.data.id);
  });
});

describe('PATCH /projects/:projectId', () => {
  it('renames the project, updates updatedAt and audits before and after', async () => {
    const { user, organizationId, session } = await newOwner();
    const created = await create(session, organizationId, {
      name: 'Sample: Old Name',
      slug: freshSlug(),
    });
    const id = created.body.data.id as string;
    const res = await request(app)
      .patch(`/api/v1/projects/${id}`)
      .set('Cookie', session.cookie)
      .set('X-CSRF-Token', session.csrfToken)
      .send({ name: ' Sample: New Name ' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      name: 'Sample: New Name',
      slug: created.body.data.slug,
    });
    expect(Date.parse(res.body.data.updatedAt)).toBeGreaterThanOrEqual(
      Date.parse(created.body.data.updatedAt),
    );
    const audit = await auditFor(id);
    expect(audit.at(-1)).toEqual({
      action: 'project.updated',
      actorUserId: user.id,
      organizationId,
      before: { name: 'Sample: Old Name' },
      after: { name: 'Sample: New Name' },
    });
  });

  it('refuses an empty name and a slug change', async () => {
    const { organizationId, session } = await newOwner();
    const created = await create(session, organizationId, {
      name: 'Sample: Keep',
      slug: freshSlug(),
    });
    for (const body of [{ name: '' }, { name: 'Sample: X', slug: freshSlug() }]) {
      const res = await request(app)
        .patch(`/api/v1/projects/${created.body.data.id}`)
        .set('Cookie', session.cookie)
        .set('X-CSRF-Token', session.csrfToken)
        .send(body);
      expect(res.status).toBe(400);
    }
  });
});

describe('DELETE /projects/:projectId', () => {
  it('deletes the project, audits it and holds the address for 30 days', async () => {
    const { user, organizationId, session } = await newOwner();
    const slug = freshSlug('gone');
    const created = await create(session, organizationId, { name: 'Sample: Gone', slug });
    const id = created.body.data.id as string;

    const before = Date.now();
    const res = await remove(session, id);
    expect(res.status).toBe(204);
    expect(
      (await request(app).get(`/api/v1/projects/${id}`).set('Cookie', session.cookie))
        .body.error,
    ).toMatchObject({ code: 'NOT_FOUND', message: 'Project not found.' });

    const [hold] = await testDb()
      .select()
      .from(slugReservations)
      .where(eq(slugReservations.slug, slug));
    expect(hold).toMatchObject({ reason: 'held', organizationId });
    const days = ((hold?.until?.getTime() ?? 0) - before) / (24 * 60 * 60 * 1000);
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);

    expect((await auditFor(id)).at(-1)).toMatchObject({
      action: 'project.deleted',
      actorUserId: user.id,
      organizationId,
      before: { name: 'Sample: Gone', slug },
    });
  });

  it('keeps a held address from other organizations, but not from its own', async () => {
    const owner = await newOwner();
    const other = await newOwner();
    const slug = freshSlug('held');
    const created = await create(owner.session, owner.organizationId, {
      name: 'Sample: Held',
      slug,
    });
    expect((await remove(owner.session, created.body.data.id)).status).toBe(204);

    const refused = await create(other.session, other.organizationId, {
      name: 'Sample: Grab',
      slug,
    });
    expect(refused.status).toBe(409);
    expect(refused.body.error.message).toBe('That address is taken. Try another.');
    expect((await check(other.session, other.organizationId, slug)).body.data).toEqual({
      slug,
      available: false,
      reason: 'taken',
    });
    expect((await check(owner.session, owner.organizationId, slug)).body.data).toEqual({
      slug,
      available: true,
    });

    const reused = await create(owner.session, owner.organizationId, {
      name: 'Sample: Back',
      slug,
    });
    expect(reused.status).toBe(201);
    expect(
      await testDb()
        .select()
        .from(slugReservations)
        .where(eq(slugReservations.slug, slug)),
    ).toEqual([]);
  });

  it('frees a held address for everyone once the hold ends', async () => {
    const owner = await newOwner();
    const other = await newOwner();
    const slug = freshSlug('expired');
    const created = await create(owner.session, owner.organizationId, {
      name: 'Sample: Expired',
      slug,
    });
    await remove(owner.session, created.body.data.id);
    await testDb()
      .update(slugReservations)
      .set({ until: new Date(Date.now() - 1000) })
      .where(eq(slugReservations.slug, slug));
    const res = await create(other.session, other.organizationId, {
      name: 'Sample: Now Mine',
      slug,
    });
    expect(res.status).toBe(201);
  });

  it('treats a takedown as reserved and never turns it into a hold', async () => {
    const { organizationId, session } = await newOwner();
    const slug = freshSlug('takedown');
    const created = await create(session, organizationId, { name: 'Sample: T', slug });
    await testDb().insert(slugReservations).values({ slug, reason: 'takedown' });
    expect((await remove(session, created.body.data.id)).status).toBe(204);
    const [row] = await testDb()
      .select()
      .from(slugReservations)
      .where(eq(slugReservations.slug, slug));
    expect(row).toMatchObject({ reason: 'takedown', organizationId: null, until: null });
    const res = await create(session, organizationId, { name: 'Sample: T2', slug });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('That address is reserved. Try another.');
  });

  it('refuses an editor (only owners and admins delete)', async () => {
    const owner = await newOwner();
    const email = uniqueEmail('editor');
    const editor = await createTestUser({ email });
    await addTestMember(owner.organizationId, editor.id, 'editor');
    const created = await create(owner.session, owner.organizationId, {
      name: 'Sample: Keep Me',
      slug: freshSlug(),
    });
    const res = await remove(await signIn(app, email), created.body.data.id);
    expect(res.status).toBe(403);
  });
});

describe('GET /organizations/:orgId/project-slugs/availability', () => {
  it('answers available, invalid, reserved and taken, normalizing the input', async () => {
    const { organizationId, session } = await newOwner();
    const taken = freshSlug('used');
    await create(session, organizationId, { name: 'Sample: Used', slug: taken });
    const free = freshSlug('free');
    const cases: [string, object][] = [
      [` ${free.toUpperCase()} `, { slug: free, available: true }],
      ['ab', { slug: 'ab', available: false, reason: 'invalid' }],
      ['', { slug: '', available: false, reason: 'invalid' }],
      ['xn--abc', { slug: 'xn--abc', available: false, reason: 'invalid' }],
      ['admin', { slug: 'admin', available: false, reason: 'reserved' }],
      [taken, { slug: taken, available: false, reason: 'taken' }],
    ];
    for (const [input, expected] of cases) {
      const res = await check(session, organizationId, input);
      expect(res.status, input).toBe(200);
      expect(res.body.data, input).toEqual(expected);
    }
  });

  it('needs a session', async () => {
    const { organizationId } = await newOwner();
    const res = await request(app)
      .get(`/api/v1/organizations/${organizationId}/project-slugs/availability`)
      .query({ slug: 'anything' });
    expect(res.status).toBe(401);
  });

  it('limits a person to 120 checks a minute', async () => {
    const { organizationId, session } = await newOwner();
    for (let i = 0; i < 120; i += 1) {
      const res = await check(session, organizationId, `check-${i}`);
      expect(res.status).toBe(200);
    }
    const res = await check(session, organizationId, 'check-final');
    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBeDefined();
  });
});
