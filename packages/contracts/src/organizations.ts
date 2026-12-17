import { z } from 'zod';

/** Roles a member can have in an organization (ACC-5). Same list as the database CHECK. */
export const ORGANIZATION_ROLES = ['owner', 'admin', 'editor', 'billing'] as const;
export type OrganizationRole = (typeof ORGANIZATION_ROLES)[number];

/**
 * Everything a role can be allowed to do. Defined in one place so the API enforces it and
 * the web app hides what a member can't use. Areas that don't exist yet are listed so the
 * matrix is decided before the routes arrive.
 */
export const PERMISSIONS = [
  'organization.read',
  'organization.update',
  'organization.delete',
  'members.read',
  'members.manage',
  'projects.read',
  'projects.write',
  'projects.delete',
  'domains.manage',
  'billing.read',
  'billing.manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const EVERYONE: readonly Permission[] = [
  'organization.read',
  'members.read',
  'projects.read',
];

/**
 * Permission matrix (docs/DECISIONS.md X-19): editors build, billing members pay, admins
 * run the team, owners can do everything. Buying a domain needs `domains.manage` and
 * `billing.manage`. Admins manage members but can't change or remove owners (enforced by
 * the members module when it arrives).
 */
export const ROLE_PERMISSIONS: Readonly<Record<OrganizationRole, readonly Permission[]>> =
  {
    owner: PERMISSIONS,
    admin: [
      ...EVERYONE,
      'organization.update',
      'members.manage',
      'projects.write',
      'projects.delete',
      'domains.manage',
      'billing.read',
    ],
    editor: [...EVERYONE, 'projects.write'],
    billing: [...EVERYONE, 'billing.read', 'billing.manage'],
  };

export function can(role: OrganizationRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** A user can own at most this many team organizations (abuse control, D-19). */
export const MAX_OWNED_TEAM_ORGANIZATIONS = 5;

export const organizationNameSchema = z.string().trim().min(1).max(100);

export const organizationSummarySchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    kind: z.enum(['personal', 'team']),
    status: z.enum(['active', 'suspended']),
    /** Your role in it. */
    role: z.enum(ORGANIZATION_ROLES),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'OrganizationSummary' });
export type OrganizationSummary = z.infer<typeof organizationSummarySchema>;

export const memberSchema = z
  .object({
    /** The membership id. */
    id: z.uuid(),
    user: z.object({ id: z.uuid(), name: z.string(), email: z.string() }),
    role: z.enum(ORGANIZATION_ROLES),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Member' });
export type Member = z.infer<typeof memberSchema>;

export const createOrganizationBody = z
  .strictObject({ name: organizationNameSchema })
  .meta({ id: 'CreateOrganizationBody' });
export type CreateOrganizationBody = z.infer<typeof createOrganizationBody>;

export const updateOrganizationBody = z
  .strictObject({ name: organizationNameSchema })
  .meta({ id: 'UpdateOrganizationBody' });
export type UpdateOrganizationBody = z.infer<typeof updateOrganizationBody>;
