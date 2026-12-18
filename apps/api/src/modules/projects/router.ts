import { paginationQuery } from '@231cloud/contracts/pagination';
import {
  createProjectBody,
  projectSchema,
  slugAvailabilityQuery,
  slugAvailabilitySchema,
  updateProjectBody,
} from '@231cloud/contracts/projects';
import type { Db } from '@231cloud/db/client';
import { z } from 'zod';
import type { ApiRouter } from '../../http/define-route.ts';
import { requestInfo } from '../../http/request-info.ts';
import { findProjectOrganizationId } from './repo.ts';
import type { ProjectService } from './service.ts';

const tags = ['projects'];
const orgParams = z.object({ orgId: z.uuid() });
const projectParams = z.object({ projectId: z.uuid() });
const NOT_FOUND = 'Project not found.';

export function registerProjectRoutes(
  api: ApiRouter,
  projects: ProjectService,
  db: Db,
): void {
  const resolve = async ({ projectId }: Record<string, string>) =>
    projectId ? findProjectOrganizationId(db, projectId) : null;

  api.route({
    method: 'get',
    path: '/organizations/:orgId/projects',
    summary: "An organization's projects, newest first",
    tags,
    auth: 'required',
    org: { permission: 'projects.read' },
    request: { params: orgParams, query: paginationQuery },
    response: { schema: z.array(projectSchema), statuses: { 200: 'The projects' } },
    handler: async ({ org, query }) => projects.list(org, query),
  });

  api.route({
    method: 'post',
    path: '/organizations/:orgId/projects',
    summary: 'Create a project with its site address',
    tags,
    auth: 'required',
    org: { permission: 'projects.write' },
    request: { params: orgParams, body: createProjectBody },
    response: {
      schema: projectSchema,
      statuses: { 201: 'Created' },
      errors: {
        409: '`SLUG_UNAVAILABLE`: the address is reserved or taken; `PROJECT_LIMIT_REACHED`: the organization is at its project limit',
      },
    },
    handler: async ({ auth, org, body, req, res }) => ({
      data: await projects.create(auth, org, body, requestInfo(req, res)),
    }),
  });

  api.route({
    method: 'get',
    path: '/organizations/:orgId/project-slugs/availability',
    summary: 'Whether a site address is free for this organization (a hint for the form)',
    tags,
    auth: 'required',
    org: { permission: 'projects.write' },
    request: { params: orgParams, query: slugAvailabilityQuery },
    response: { schema: slugAvailabilitySchema, statuses: { 200: 'The answer' } },
    handler: async ({ auth, org, query }) => ({
      data: await projects.checkSlug(auth, org, query.slug),
    }),
  });

  api.route({
    method: 'get',
    path: '/projects/:projectId',
    summary: 'One project',
    tags,
    auth: 'required',
    org: { permission: 'projects.read', resolve, notFoundMessage: NOT_FOUND },
    request: { params: projectParams },
    response: { schema: projectSchema, statuses: { 200: 'The project' } },
    handler: async ({ org, params }) => ({
      data: await projects.get(org, params.projectId),
    }),
  });

  api.route({
    method: 'patch',
    path: '/projects/:projectId',
    summary: 'Rename a project',
    tags,
    auth: 'required',
    org: { permission: 'projects.write', resolve, notFoundMessage: NOT_FOUND },
    request: { params: projectParams, body: updateProjectBody },
    response: { schema: projectSchema, statuses: { 200: 'Renamed' } },
    handler: async ({ auth, org, params, body, req, res }) => ({
      data: await projects.rename(
        auth,
        org,
        params.projectId,
        body,
        requestInfo(req, res),
      ),
    }),
  });

  api.route({
    method: 'delete',
    path: '/projects/:projectId',
    summary: 'Delete a project (its address is held for the organization for 30 days)',
    tags,
    auth: 'required',
    org: { permission: 'projects.delete', resolve, notFoundMessage: NOT_FOUND },
    request: { params: projectParams },
    response: { schema: z.null(), statuses: { 204: 'Deleted' } },
    handler: async ({ auth, org, params, req, res }) => {
      await projects.remove(auth, org, params.projectId, requestInfo(req, res));
      return { status: 204, data: null };
    },
  });
}
