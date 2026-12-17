import { randomUUID } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, describe, expect, inject, it } from 'vitest';
import { createAccount } from '../src/accounts.ts';
import type { DbExecutor } from '../src/client.ts';
import { memberships } from '../src/schema/memberships.ts';
import { organizations } from '../src/schema/organizations.ts';
import { users } from '../src/schema/users.ts';
import { pgErrorCode, rollbackRunner } from './helpers.ts';

const { withRollback, end } = rollbackRunner(inject('databaseUrl'));
afterAll(end);

const CHECK = '23514';

/**
 * The rules are deferred to COMMIT, and these tests roll back, so each check forces them
 * to run now (`set constraints all immediate`) inside a savepoint, then restores deferral.
 */
async function atCommit(
  tx: DbExecutor,
  change: (sp: DbExecutor) => Promise<unknown>,
): Promise<string | null> {
  const code = await pgErrorCode(tx, async (sp) => {
    await change(sp);
    await sp.execute(sql`set constraints all immediate`);
  });
  await tx.execute(sql`set constraints all deferred`);
  return code;
}

async function account(tx: DbExecutor) {
  const created = await createAccount(tx, {
    email: `rules-${randomUUID()}@example.com`,
    name: 'Sample: Rules',
    passwordHash: '!no-password-set',
  });
  if (!created) throw new Error('account exists');
  return created;
}

/** A user with no personal organization (only possible outside the API). */
async function bareUser(tx: DbExecutor) {
  const [user] = await tx
    .insert(users)
    .values({
      email: `bare-${randomUUID()}@example.com`,
      name: 'Sample: Bare',
      passwordHash: '!',
    })
    .returning();
  if (!user) throw new Error('user insert returned nothing');
  return user;
}

async function team(tx: DbExecutor, ownerId: string) {
  const [org] = await tx
    .insert(organizations)
    .values({ name: 'Sample: Team', kind: 'team' })
    .returning();
  if (!org) throw new Error('organization insert returned nothing');
  await tx
    .insert(memberships)
    .values({ organizationId: org.id, userId: ownerId, role: 'owner' });
  return org;
}

const roleOf = (organizationId: string, userId: string) =>
  and(eq(memberships.organizationId, organizationId), eq(memberships.userId, userId));

describe('membership rules (checked at commit)', () => {
  it('accepts a new account: personal organization with its owner', () =>
    withRollback(async (tx) => {
      expect(await atCommit(tx, (sp) => account(sp))).toBeNull();
    }));

  it('refuses a team organization without an owner', () =>
    withRollback(async (tx) => {
      expect(
        await atCommit(tx, (sp) =>
          sp.insert(organizations).values({ name: 'Sample: Empty', kind: 'team' }),
        ),
      ).toBe(CHECK);
    }));

  it('refuses demoting or removing the last owner', () =>
    withRollback(async (tx) => {
      const { user } = await account(tx);
      const org = await team(tx, user.id);
      expect(
        await atCommit(tx, (sp) =>
          sp.update(memberships).set({ role: 'admin' }).where(roleOf(org.id, user.id)),
        ),
      ).toBe(CHECK);
      expect(
        await atCommit(tx, (sp) => sp.delete(memberships).where(roleOf(org.id, user.id))),
      ).toBe(CHECK);
    }));

  it('allows handing ownership over within one transaction', () =>
    withRollback(async (tx) => {
      const { user: first } = await account(tx);
      const { user: second } = await account(tx);
      const org = await team(tx, first.id);
      expect(
        await atCommit(tx, async (sp) => {
          await sp
            .insert(memberships)
            .values({ organizationId: org.id, userId: second.id, role: 'admin' });
          await sp
            .update(memberships)
            .set({ role: 'owner' })
            .where(roleOf(org.id, second.id));
          await sp
            .update(memberships)
            .set({ role: 'editor' })
            .where(roleOf(org.id, first.id));
        }),
      ).toBeNull();
    }));

  it('keeps a personal organization to exactly its owner', () =>
    withRollback(async (tx) => {
      const { user, personalOrganizationId: orgId } = await account(tx);
      const { user: other } = await account(tx);
      expect(
        await atCommit(tx, (sp) =>
          sp
            .insert(memberships)
            .values({ organizationId: orgId, userId: other.id, role: 'editor' }),
        ),
      ).toBe(CHECK);
      expect(
        await atCommit(tx, (sp) =>
          sp.update(memberships).set({ role: 'admin' }).where(roleOf(orgId, user.id)),
        ),
      ).toBe(CHECK);
      const bare = await bareUser(tx);
      expect(
        await atCommit(tx, (sp) =>
          sp
            .update(organizations)
            .set({ personalOwnerUserId: bare.id })
            .where(eq(organizations.id, orgId)),
        ),
      ).toBe(CHECK);
    }));

  it('lets an organization be deleted with its memberships', () =>
    withRollback(async (tx) => {
      const { user } = await account(tx);
      const org = await team(tx, user.id);
      expect(
        await atCommit(tx, (sp) =>
          sp.delete(organizations).where(eq(organizations.id, org.id)),
        ),
      ).toBeNull();
    }));

  it("refuses deleting a user who is a team organization's only owner", () =>
    withRollback(async (tx) => {
      const user = await bareUser(tx);
      await team(tx, user.id);
      expect(
        await atCommit(tx, (sp) => sp.delete(users).where(eq(users.id, user.id))),
      ).toBe(CHECK);
    }));
});
