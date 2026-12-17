import {
  createOrganizationBody,
  memberSchema,
  organizationSummarySchema,
  updateOrganizationBody,
} from '@231cloud/contracts/organizations';
import { paginationQuery } from '@231cloud/contracts/pagination';
import { z } from 'zod';
import type { ApiRouter } from '../../http/define-route.ts';
import { requestInfo } from '../../http/request-info.ts';
import type { OrganizationService } from './service.ts';

const tags = ['organizations'];
const orgParams = z.object({ orgId: z.uuid() });

export function registerOrganizationRoutes(
  api: ApiRouter,
  organizations: OrganizationService,
): void {
  api.route({
    method: 'get',
    path: '/organizations',
    summary: 'Your organizations and your role in each',
    tags,
    auth: 'required',
    request: { query: paginationQuery },
    response: {
      schema: z.array(organizationSummarySchema),
      statuses: { 200: 'Your organizations, personal first' },
    },
    handler: async ({ auth, query }) => organizations.list(auth, query),
  });

  api.route({
    method: 'post',
    path: '/organizations',
    summary: 'Create a team organization (you become its owner)',
    tags,
    auth: 'required',
    request: { body: createOrganizationBody },
    response: { schema: organizationSummarySchema, statuses: { 201: 'Created' } },
    handler: async ({ auth, body, req, res }) => ({
      data: await organizations.create(auth, body, requestInfo(req, res)),
    }),
  });

  api.route({
    method: 'get',
    path: '/organizations/:orgId',
    summary: 'One of your organizations',
    tags,
    auth: 'required',
    org: { permission: 'organization.read' },
    request: { params: orgParams },
    response: {
      schema: organizationSummarySchema,
      statuses: { 200: 'The organization' },
    },
    handler: async ({ org }) => ({ data: organizations.get(org) }),
  });

  api.route({
    method: 'patch',
    path: '/organizations/:orgId',
    summary: 'Rename an organization',
    tags,
    auth: 'required',
    org: { permission: 'organization.update' },
    request: { params: orgParams, body: updateOrganizationBody },
    response: { schema: organizationSummarySchema, statuses: { 200: 'Renamed' } },
    handler: async ({ auth, org, body, req, res }) => ({
      data: await organizations.rename(auth, org, body, requestInfo(req, res)),
    }),
  });

  api.route({
    method: 'get',
    path: '/organizations/:orgId/members',
    summary: 'Members of an organization',
    tags,
    auth: 'required',
    org: { permission: 'members.read' },
    request: { params: orgParams, query: paginationQuery },
    response: {
      schema: z.array(memberSchema),
      statuses: { 200: 'Members, owners first' },
    },
    handler: async ({ org, query }) => organizations.members(org, query),
  });
}
