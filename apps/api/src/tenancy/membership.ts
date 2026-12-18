import {
  can,
  type OrganizationRole,
  type Permission,
} from '@231cloud/contracts/organizations';
import type { DbExecutor } from '@231cloud/db/client';
import { memberships } from '@231cloud/db/schema/memberships';
import { organizations, type Organization } from '@231cloud/db/schema/organizations';
import { tenantScope, type TenantScope } from '@231cloud/db/tenant';
import { and, eq } from 'drizzle-orm';
import { AppError } from '../errors.ts';

/** The organization a request acts on, after the membership and permission checks. */
export interface OrgContext {
  scope: TenantScope;
  role: OrganizationRole;
  organization: Pick<Organization, 'id' | 'name' | 'kind' | 'status' | 'createdAt'>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const orgNotFound = (message = 'Organization not found.') =>
  new AppError(404, 'NOT_FOUND', message);

/** One query: the caller's membership in the organization, with the organization. */
export async function loadMembership(
  db: DbExecutor,
  userId: string,
  organizationId: string,
): Promise<{ role: OrganizationRole; organization: OrgContext['organization'] } | null> {
  const [row] = await db
    .select({
      role: memberships.role,
      id: organizations.id,
      name: organizations.name,
      kind: organizations.kind,
      status: organizations.status,
      createdAt: organizations.createdAt,
    })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.organizationId))
    .where(
      and(eq(memberships.organizationId, organizationId), eq(memberships.userId, userId)),
    );
  if (!row) return null;
  const { role, ...organization } = row;
  return { role, organization };
}

/**
 * The membership check every organization route runs (docs/SECURITY.md §2.1):
 * - not a member, no such organization or a malformed id → 404 (outsiders learn nothing);
 * - a member whose role lacks the permission → 403;
 * - a suspended organization → 403 on changes, reads still allowed.
 */
export async function authorizeOrganization(
  db: DbExecutor,
  input: {
    userId: string;
    organizationId: string | null | undefined;
    permission: Permission;
    unsafe: boolean;
    notFoundMessage?: string;
  },
): Promise<OrgContext> {
  const { organizationId } = input;
  const notFound = () => orgNotFound(input.notFoundMessage);
  if (!organizationId || !UUID.test(organizationId)) throw notFound();
  const membership = await loadMembership(db, input.userId, organizationId);
  if (!membership) throw notFound();
  if (!can(membership.role, input.permission)) {
    throw new AppError(
      403,
      'FORBIDDEN',
      "Your role in this organization doesn't allow this.",
    );
  }
  if (input.unsafe && membership.organization.status === 'suspended') {
    throw new AppError(
      403,
      'FORBIDDEN',
      'This organization is suspended. Contact support.',
    );
  }
  return { scope: tenantScope(organizationId), ...membership };
}
