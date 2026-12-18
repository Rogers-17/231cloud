import { randomUUID } from 'node:crypto';
import {
  can,
  ORGANIZATION_ROLES,
  type OrganizationRole,
} from '@231cloud/contracts/organizations';
import { memberships } from '@231cloud/db/schema/memberships';
import { organizations } from '@231cloud/db/schema/organizations';
import { projects } from '@231cloud/db/schema/projects';
import type { TenantScope } from '@231cloud/db/tenant';
import { asc, eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { RouteInfo } from '../src/http/define-route.ts';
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

/**
 * Cross-tenant suite (docs/SECURITY.md §2.1, Phase 1 gate). Every route in the catalog that
 * declares `org` is called as an outsider, with unknown ids, signed out, without the CSRF
 * token, as each role, and on a suspended organization. Expectations come from the
 * permission matrix, so the suite follows it when it changes.
 */

// A test-only resource reached by a flat path, to prove the resolver path (1.9 projects).
const widgets = new Map<string, string>();
const resolveWidget = async ({ widgetId }: Record<string, string>) =>
  (widgetId && widgets.get(widgetId)) ?? null;

const { app, routes } = testApp({
  registerRoutes: (api) => {
    api.route({
      method: 'get',
      path: '/test-widgets/:widgetId',
      summary: 'Test only',
      auth: 'required',
      org: { permission: 'projects.read', resolve: resolveWidget },
      response: {
        schema: z.object({ organizationId: z.string() }),
        statuses: { 200: 'OK' },
      },
      handler: async ({ org }) => ({
        data: { organizationId: org.scope.organizationId },
      }),
    });
    api.route({
      method: 'delete',
      path: '/test-widgets/:widgetId',
      summary: 'Test only',
      auth: 'required',
      org: { permission: 'projects.delete', resolve: resolveWidget },
      response: { schema: z.null(), statuses: { 204: 'Deleted' } },
      handler: async () => ({ status: 204, data: null }),
    });
  },
});

/** How to fill each path parameter for an organization. A new parameter needs an entry. */
const PARAM_FIXTURES: Record<string, (organizationId: string) => Promise<string>> = {
  orgId: async (organizationId) => organizationId,
  widgetId: async (organizationId) => {
    const id = randomUUID();
    widgets.set(id, organizationId);
    return id;
  },
  // A fresh project each time, so a DELETE in one test doesn't affect the next.
  projectId: async (organizationId) => {
    const [row] = await testDb()
      .insert(projects)
      .values({
        organizationId,
        name: 'Sample: Cross-tenant project',
        slug: `ct-${randomUUID().slice(0, 13)}`,
      })
      .returning({ id: projects.id });
    if (!row) throw new Error('project fixture insert returned nothing');
    return row.id;
  },
};

const orgRoutes = routes().filter(
  (r): r is RouteInfo & { org: NonNullable<RouteInfo['org']> } => Boolean(r.org),
);
const isUnsafe = (r: RouteInfo) => r.method !== 'get';
const label = (r: RouteInfo) => `${r.method.toUpperCase()} ${r.path}`;

async function pathFor(
  route: RouteInfo,
  organizationId: string,
  override?: string,
): Promise<string> {
  let path = route.path;
  for (const [, name = ''] of route.path.matchAll(/:([A-Za-z0-9_]+)/g)) {
    const fixture = PARAM_FIXTURES[name];
    if (!fixture) throw new Error(`add a PARAM_FIXTURES entry for :${name}`);
    const isTarget = route.org?.resolved ? name !== 'orgId' : name === 'orgId';
    const value =
      isTarget && override !== undefined ? override : await fixture(organizationId);
    path = path.replace(`:${name}`, value);
  }
  return `/api/v1${path}`;
}

function call(route: RouteInfo, path: string, who?: SignedIn, csrf = true) {
  let req = request(app)[route.method](path);
  if (who) req = req.set('Cookie', who.cookie);
  if (who && csrf && isUnsafe(route)) req = req.set('X-CSRF-Token', who.csrfToken);
  return isUnsafe(route) && route.method !== 'delete' ? req.send({}) : req;
}

async function snapshot(organizationId: string) {
  const db = testDb();
  return {
    organization: await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, organizationId)),
    members: await db
      .select()
      .from(memberships)
      .where(eq(memberships.organizationId, organizationId))
      .orderBy(asc(memberships.id)),
    projects: await db
      .select()
      .from(projects)
      .where(eq(projects.organizationId, organizationId))
      .orderBy(asc(projects.id)),
  };
}

let orgA: string;
let suspendedOrg: string;
const roleIn: Partial<Record<OrganizationRole, SignedIn>> = {};
let outsider: SignedIn;

beforeAll(async () => {
  const people = await Promise.all(
    ORGANIZATION_ROLES.map(async (role) => {
      const email = uniqueEmail(role);
      return { role, email, user: await createTestUser({ email }) };
    }),
  );
  const owner = people.find((p) => p.role === 'owner');
  if (!owner) throw new Error('no owner');
  orgA = await createTestOrganization(owner.user.id, 'Sample: Org A');
  suspendedOrg = await createTestOrganization(owner.user.id, 'Sample: Suspended Org');
  for (const person of people) {
    if (person.role !== 'owner') {
      await addTestMember(orgA, person.user.id, person.role);
      await addTestMember(suspendedOrg, person.user.id, person.role);
    }
    roleIn[person.role] = await signIn(app, person.email);
  }
  await testDb()
    .update(organizations)
    .set({ status: 'suspended' })
    .where(eq(organizations.id, suspendedOrg));

  const outsiderEmail = uniqueEmail('outsider');
  const other = await createTestUser({ email: outsiderEmail });
  await createTestOrganization(other.id, 'Sample: Org B');
  outsider = await signIn(app, outsiderEmail);
});

const as = (role: OrganizationRole): SignedIn => {
  const who = roleIn[role];
  if (!who) throw new Error(`not signed in as ${role}`);
  return who;
};

describe('cross-tenant suite', () => {
  it('covers the organization routes', () => {
    const covered = orgRoutes.map(label);
    for (const expected of [
      'GET /organizations/:orgId',
      'PATCH /organizations/:orgId',
      'GET /organizations/:orgId/members',
      'GET /organizations/:orgId/projects',
      'POST /organizations/:orgId/projects',
      'GET /organizations/:orgId/project-slugs/availability',
      'GET /projects/:projectId',
      'PATCH /projects/:projectId',
      'DELETE /projects/:projectId',
      'GET /test-widgets/:widgetId',
    ]) {
      expect(covered).toContain(expected);
    }
  });

  describe.each(orgRoutes.map((r) => [label(r), r] as const))('%s', (_name, route) => {
    it('answers 404 to an outsider and changes nothing in the other organization', async () => {
      const path = await pathFor(route, orgA);
      const before = await snapshot(orgA);
      const res = await call(route, path, outsider);
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: route.org.notFoundMessage ?? 'Organization not found.',
      });
      expect(await snapshot(orgA)).toEqual(before);
    });

    it('answers 404 to an unknown or malformed id', async () => {
      for (const id of [randomUUID(), 'not-a-uuid']) {
        const res = await call(route, await pathFor(route, orgA, id), as('owner'));
        expect(res.status, id).toBe(404);
        expect(res.body.error.code).toBe('NOT_FOUND');
      }
    });

    it('answers 401 when signed out', async () => {
      const res = await call(route, await pathFor(route, orgA));
      expect(res.status).toBe(401);
    });

    it.runIf(isUnsafe(route))(
      'answers 403 CSRF_FAILED without the CSRF token',
      async () => {
        const res = await call(route, await pathFor(route, orgA), as('owner'), false);
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('CSRF_FAILED');
      },
    );

    it.each(ORGANIZATION_ROLES)('follows the permission matrix for %s', async (role) => {
      const res = await call(route, await pathFor(route, orgA), as(role));
      if (can(role, route.org.permission)) {
        expect([403, 404]).not.toContain(res.status);
      } else {
        expect(res.status).toBe(403);
        expect(res.body.error).toMatchObject({
          code: 'FORBIDDEN',
          message: "Your role in this organization doesn't allow this.",
        });
      }
    });

    it('allows reads but refuses changes on a suspended organization', async () => {
      const res = await call(route, await pathFor(route, suspendedOrg), as('owner'));
      if (isUnsafe(route)) {
        expect(res.status).toBe(403);
        expect(res.body.error.message).toBe(
          'This organization is suspended. Contact support.',
        );
      } else {
        expect(res.status).toBe(200);
      }
    });
  });
});

describe('TenantScope', () => {
  it('cannot be made from a plain organization id', () => {
    // @ts-expect-error a TenantScope only comes from the membership check
    const scope: TenantScope = { organizationId: orgA };
    expect(scope.organizationId).toBe(orgA);
  });
});
