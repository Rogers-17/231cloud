import { z } from 'zod';
import { SLUG_UNAVAILABLE_REASONS, slugSchema } from './slugs.ts';

/**
 * Projects (PUB-1). Until plans exist (Phase 4) an organization can have this many, as an
 * abuse limit like the team limit (owner decision 18 Dec 2026, docs/DECISIONS.md X-22).
 */
export const MAX_PROJECTS_PER_ORGANIZATION = 10;

export const PROJECT_STATUSES = [
  'draft',
  'published',
  'unpublished',
  'suspended',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const projectNameSchema = z.string().trim().min(1).max(60);

export const projectSchema = z
  .object({
    id: z.uuid(),
    organizationId: z.uuid(),
    name: z.string(),
    slug: z.string(),
    /** Where the site is (or will be) served. Not live until the project is published. */
    url: z.url(),
    status: z.enum(PROJECT_STATUSES),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'Project' });
export type Project = z.infer<typeof projectSchema>;

export const createProjectBody = z
  .strictObject({ name: projectNameSchema, slug: slugSchema })
  .meta({ id: 'CreateProjectBody' });
export type CreateProjectBody = z.infer<typeof createProjectBody>;

export const updateProjectBody = z
  .strictObject({ name: projectNameSchema })
  .meta({ id: 'UpdateProjectBody' });
export type UpdateProjectBody = z.infer<typeof updateProjectBody>;

/** A plain string: an invalid or empty address answers `available: false`, not 400. */
export const slugAvailabilityQuery = z.strictObject({
  slug: z.string().max(100).default(''),
});

export const slugAvailabilitySchema = z
  .object({
    slug: z.string(),
    available: z.boolean(),
    reason: z.enum(SLUG_UNAVAILABLE_REASONS).optional(),
  })
  .meta({ id: 'SlugAvailability' });
export type SlugAvailability = z.infer<typeof slugAvailabilitySchema>;
