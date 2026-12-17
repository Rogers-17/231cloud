import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApiRouter, type RouteAuth } from '../src/http/define-route.ts';
import { testApp } from './helpers.ts';

/**
 * Routes with a path parameter that aren't organization routes. Each one is scoped to the
 * signed-in user and has its own cross-user test, named here.
 */
const USER_SCOPED_ROUTES: Record<string, string> = {
  'DELETE /me/sessions/:id':
    "only the caller's sessions; me.test.ts proves another user's session id is a 404",
};

const { routes } = testApp();

describe('route catalog (docs/CONVENTIONS.md §3)', () => {
  it('declares how every parameterized route is scoped', () => {
    const undeclared = routes()
      .filter((r) => r.path.includes(':') && !r.org)
      .map((r) => `${r.method.toUpperCase()} ${r.path}`)
      .filter((name) => !(name in USER_SCOPED_ROUTES));
    expect(
      undeclared,
      'add `org` to these routes, or a reasoned allowlist entry',
    ).toEqual([]);
  });

  it('runs the membership check on every route under /organizations/:orgId', () => {
    const unchecked = routes().filter(
      (r) => r.path.startsWith('/organizations/:orgId') && r.org?.resolved !== false,
    );
    expect(unchecked).toEqual([]);
  });

  it('keeps the allowlist to routes that exist', () => {
    const names = routes().map((r) => `${r.method.toUpperCase()} ${r.path}`);
    for (const name of Object.keys(USER_SCOPED_ROUTES)) expect(names).toContain(name);
  });
});

describe('the org option', () => {
  const routeAuth: RouteAuth = {
    authenticate: async () => null,
    csrfTokenValid: () => true,
    authorizeOrganization: async () => {
      throw new Error('not called');
    },
  };
  const api = createApiRouter(new OpenAPIRegistry(), '/api/v1', routeAuth);
  const base = {
    summary: 'x',
    response: { schema: z.null(), statuses: { 200: 'OK' } },
    handler: async () => ({ data: null }),
  };

  it('needs a required session', () => {
    expect(() =>
      api.route({
        ...base,
        method: 'get',
        path: '/organizations/:orgId/x',
        org: { permission: 'organization.read' },
      }),
    ).toThrow("org needs auth: 'required'");
  });

  it('needs an :orgId parameter or a resolver', () => {
    expect(() =>
      api.route({
        ...base,
        method: 'get',
        path: '/things/:id',
        auth: 'required',
        org: { permission: 'organization.read' },
      }),
    ).toThrow('org needs an :orgId path parameter or a resolver');
  });
});
