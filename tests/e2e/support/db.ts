import { randomUUID } from 'node:crypto';
import type { OrganizationRole } from '../../../packages/contracts/src/organizations.ts';
import { hashPassword } from '../../../apps/api/src/auth/password.ts';
import { createAccount } from '../../../packages/db/src/accounts.ts';
import { createDb, createPool } from '../../../packages/db/src/client.ts';
import { memberships } from '../../../packages/db/src/schema/memberships.ts';
import { organizations } from '../../../packages/db/src/schema/organizations.ts';
import { projects } from '../../../packages/db/src/schema/projects.ts';

/**
 * Test data straight in the local database, for what the UI can't do yet (adding a member
 * before invitations exist) and to avoid registration rate limits. Local databases only.
 */

export const E2E_PASSWORD = 'correct horse battery staple 231';

let pool: ReturnType<typeof createPool> | null = null;

function db() {
  const url = process.env.DATABASE_URL;
  if (!url)
    throw new Error('DATABASE_URL is not set: run the browser tests from the repo root');
  const host = new URL(url).hostname;
  if (host !== '127.0.0.1' && host !== 'localhost') {
    throw new Error(`refusing to write test data to a non-local database (${host})`);
  }
  pool ??= createPool(url, { max: 2 });
  return createDb(pool);
}

export async function closeDb(): Promise<void> {
  await pool?.end();
  pool = null;
}

export function uniqueEmail(label: string): string {
  return `e2e-${label}-${randomUUID().slice(0, 8)}@example.com`;
}

export interface TestUser {
  id: string;
  email: string;
  name: string;
  password: string;
  personalOrganizationId: string;
}

export async function createUser(
  options: { label?: string; name?: string; verified?: boolean } = {},
): Promise<TestUser> {
  const email = uniqueEmail(options.label ?? 'user');
  const name = options.name ?? `Sample: E2E ${options.label ?? 'user'}`;
  const passwordHash = await hashPassword(E2E_PASSWORD);
  const created = await db().transaction((tx) =>
    createAccount(tx, {
      email,
      name,
      passwordHash,
      ...(options.verified === false ? {} : { emailVerifiedAt: new Date() }),
    }),
  );
  if (!created) throw new Error('test user already exists');
  return {
    id: created.user.id,
    email,
    name,
    password: E2E_PASSWORD,
    personalOrganizationId: created.personalOrganizationId,
  };
}

export async function createTeam(ownerId: string, name: string): Promise<string> {
  return db().transaction(async (tx) => {
    const [org] = await tx
      .insert(organizations)
      .values({ name, kind: 'team' })
      .returning({ id: organizations.id });
    if (!org) throw new Error('organization insert returned nothing');
    await tx
      .insert(memberships)
      .values({ organizationId: org.id, userId: ownerId, role: 'owner' });
    return org.id;
  });
}

export async function addMember(
  organizationId: string,
  userId: string,
  role: OrganizationRole,
): Promise<void> {
  await db().insert(memberships).values({ organizationId, userId, role });
}

/** A unique, valid site address for a test project. */
export function uniqueSlug(label: string): string {
  return `e2e-${label}-${randomUUID().slice(0, 8)}`;
}

export async function createProject(
  organizationId: string,
  name: string,
  slug = uniqueSlug('project'),
): Promise<{ id: string; slug: string }> {
  const [project] = await db()
    .insert(projects)
    .values({ organizationId, name, slug })
    .returning({ id: projects.id, slug: projects.slug });
  if (!project) throw new Error('project insert returned nothing');
  return project;
}
