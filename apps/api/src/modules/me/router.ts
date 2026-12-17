import { meSchema, sessionSummarySchema } from '@231cloud/contracts/auth';
import { updateProfileBody } from '@231cloud/contracts/profile';
import { z } from 'zod';
import { clearSessionCookie } from '../../auth/cookies.ts';
import type { ApiRouter } from '../../http/define-route.ts';
import { requestInfo } from '../../http/request-info.ts';
import type { MeService } from './service.ts';

const tags = ['me'];

export function registerMeRoutes(api: ApiRouter, me: MeService): void {
  api.route({
    method: 'get',
    path: '/me',
    summary: 'The signed-in user, their personal organization and the CSRF token',
    tags,
    auth: 'required',
    response: { schema: meSchema, statuses: { 200: 'Signed-in user' } },
    handler: async ({ auth }) => ({ data: await me.me(auth) }),
  });

  api.route({
    method: 'patch',
    path: '/me',
    summary: 'Update your name, phone or time zone',
    tags,
    auth: 'required',
    request: { body: updateProfileBody },
    response: { schema: meSchema, statuses: { 200: 'Updated' } },
    handler: async ({ auth, body, req, res }) => ({
      data: await me.updateProfile(auth, body, requestInfo(req, res)),
    }),
  });

  api.route({
    method: 'get',
    path: '/me/sessions',
    summary: 'Your signed-in sessions',
    tags,
    auth: 'required',
    response: { schema: z.array(sessionSummarySchema), statuses: { 200: 'Sessions' } },
    handler: async ({ auth }) => ({ data: await me.listSessions(auth) }),
  });

  api.route({
    method: 'delete',
    path: '/me/sessions/:id',
    summary: 'Sign out one of your sessions',
    tags,
    auth: 'required',
    request: { params: z.object({ id: z.uuid() }) },
    response: {
      schema: z.null(),
      statuses: { 204: 'Signed out', 404: 'Not one of your sessions' },
    },
    handler: async ({ auth, params, req, res }) => {
      await me.revokeSession(auth, params.id, requestInfo(req, res));
      if (params.id === auth.sessionId) clearSessionCookie(res);
      return { status: 204, data: null };
    },
  });

  api.route({
    method: 'delete',
    path: '/me/sessions',
    summary: 'Sign out every session except this one',
    tags,
    auth: 'required',
    response: { schema: z.null(), statuses: { 204: 'Other sessions signed out' } },
    handler: async ({ auth, req, res }) => {
      await me.revokeOtherSessions(auth, requestInfo(req, res));
      return { status: 204, data: null };
    },
  });
}
