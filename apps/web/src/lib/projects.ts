import { projectSchema, type Project } from '@231cloud/contracts/projects';
import type { StatusKind } from '@231cloud/ui/components/status-dot';
import { z } from 'zod';
import { api } from './api';

/** Customer sites are served at `<slug>.<SITES_DOMAIN>` (X-13). Set at build time. */
export const SITES_DOMAIN =
  process.env.NEXT_PUBLIC_SITES_DOMAIN ?? 'site.231cloud.online';

export function fetchProjects(organizationId: string, signal?: AbortSignal) {
  return api(
    'GET',
    `/organizations/${organizationId}/projects?pageSize=100`,
    z.array(projectSchema),
    signal ? { signal } : {},
  );
}

export function fetchProject(projectId: string, signal?: AbortSignal) {
  return api('GET', `/projects/${projectId}`, projectSchema, signal ? { signal } : {});
}

/** How a project's status reads in the dashboard: a dot kind and its label. */
export function projectStatus(status: Project['status']): {
  kind: StatusKind;
  label: string;
} {
  switch (status) {
    case 'published':
      return { kind: 'live', label: 'Live' };
    case 'unpublished':
      return { kind: 'queued', label: 'Unpublished' };
    case 'suspended':
      return { kind: 'failed', label: 'Suspended' };
    case 'draft':
      return { kind: 'draft', label: 'Draft' };
  }
}

/** The address without the scheme, as people read it: `kollies-cookshop.site.231cloud.online`. */
export function displayAddress(url: string): string {
  return url.replace(/^https:\/\//, '');
}
