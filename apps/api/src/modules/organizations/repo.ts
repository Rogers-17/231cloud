import type { OrganizationRole } from '@231cloud/contracts/organizations';
import type { DbExecutor } from '@231cloud/db/client';
import { memberships } from '@231cloud/db/schema/memberships';
import { organizations, type Organization } from '@231cloud/db/schema/organizations';
import { users } from '@231cloud/db/schema/users';
import type { TenantScope } from '@231cloud/db/tenant';
import { and, asc, count, eq, sql } from 'drizzle-orm';

export interface Page {
  page: number;
  pageSize: number;
}

export type OrganizationWithRole = Pick<
  Organization,
  'id' | 'name' | 'kind' | 'status' | 'createdAt'
> & { role: OrganizationRole };

const organizationColumns = {
  id: organizations.id,
  name: organizations.name,
  kind: organizations.kind,
  status: organizations.status,
  createdAt: organizations.createdAt,
};

/** The organizations a user belongs to, personal first, then by name. User-scoped. */
export async function listForUser(
  db: DbExecutor,
  userId: string,
  { page, pageSize }: Page,
): Promise<{ rows: OrganizationWithRole[]; total: number }> {
  const rows = await db
    .select({ ...organizationColumns, role: memberships.role })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.organizationId))
    .where(eq(memberships.userId, userId))
    .orderBy(
      sql`${organizations.kind} = 'personal' desc`,
      asc(organizations.name),
      asc(organizations.id),
    )
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const [total] = await db
    .select({ n: count() })
    .from(memberships)
    .where(eq(memberships.userId, userId));
  return { rows, total: total?.n ?? 0 };
}

/**
 * Locks the user's row so two parallel requests can't both pass the team limit, then
 * counts the team organizations they own.
 */
export async function lockAndCountOwnedTeams(
  tx: DbExecutor,
  userId: string,
): Promise<number> {
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update');
  const [row] = await tx
    .select({ n: count() })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.organizationId))
    .where(
      and(
        eq(memberships.userId, userId),
        eq(memberships.role, 'owner'),
        eq(organizations.kind, 'team'),
      ),
    );
  return row?.n ?? 0;
}

/** A team organization and its owner membership (call inside a transaction). */
export async function insertTeamOrganization(
  tx: DbExecutor,
  name: string,
  ownerUserId: string,
): Promise<OrganizationWithRole> {
  const [organization] = await tx
    .insert(organizations)
    .values({ name, kind: 'team' })
    .returning(organizationColumns);
  if (!organization) throw new Error('organization insert returned nothing');
  await tx
    .insert(memberships)
    .values({ organizationId: organization.id, userId: ownerUserId, role: 'owner' });
  return { ...organization, role: 'owner' };
}

export async function renameOrganization(
  db: DbExecutor,
  scope: TenantScope,
  name: string,
): Promise<Omit<OrganizationWithRole, 'role'>> {
  const [organization] = await db
    .update(organizations)
    .set({ name })
    .where(eq(organizations.id, scope.organizationId))
    .returning(organizationColumns);
  if (!organization) throw new Error('organization update returned nothing');
  return organization;
}

export interface MemberRow {
  id: string;
  role: OrganizationRole;
  createdAt: Date;
  userId: string;
  name: string;
  email: string;
}

/** Members of one organization, owners first, then by name. */
export async function listMembers(
  db: DbExecutor,
  scope: TenantScope,
  { page, pageSize }: Page,
): Promise<{ rows: MemberRow[]; total: number }> {
  const rows = await db
    .select({
      id: memberships.id,
      role: memberships.role,
      createdAt: memberships.createdAt,
      userId: users.id,
      name: users.name,
      email: users.email,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.organizationId, scope.organizationId))
    .orderBy(
      sql`${memberships.role} = 'owner' desc`,
      asc(users.name),
      asc(memberships.id),
    )
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const [total] = await db
    .select({ n: count() })
    .from(memberships)
    .where(eq(memberships.organizationId, scope.organizationId));
  return { rows, total: total?.n ?? 0 };
}
