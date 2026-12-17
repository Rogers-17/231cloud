import { memberships } from './schema/memberships.ts';
import { organizations } from './schema/organizations.ts';
import { users, type User } from './schema/users.ts';
import type { DbExecutor } from './client.ts';

export interface NewAccount {
  email: string;
  name: string;
  passwordHash: string;
  emailVerifiedAt?: Date;
}

/**
 * Creates a user, their personal organization (named after them) and the owner membership.
 * Returns null, inserting nothing, when the email is already registered. Call it inside a
 * transaction so the three rows exist together or not at all.
 */
export async function createAccount(
  tx: DbExecutor,
  account: NewAccount,
): Promise<{ user: User; personalOrganizationId: string } | null> {
  const [user] = await tx
    .insert(users)
    .values(account)
    .onConflictDoNothing({ target: users.email })
    .returning();
  if (!user) return null;
  const [organization] = await tx
    .insert(organizations)
    .values({ name: user.name, kind: 'personal', personalOwnerUserId: user.id })
    .returning({ id: organizations.id });
  if (!organization) throw new Error('organization insert returned nothing');
  await tx
    .insert(memberships)
    .values({ organizationId: organization.id, userId: user.id, role: 'owner' });
  return { user, personalOrganizationId: organization.id };
}
