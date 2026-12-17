import { eq, sql } from 'drizzle-orm';
import { afterAll, describe, expect, inject, it } from 'vitest';
import { memberships } from '../src/schema/memberships.ts';
import { organizations } from '../src/schema/organizations.ts';
import { users } from '../src/schema/users.ts';
import {
  countSampleUsers,
  runSeed,
  SAMPLE_ACCOUNTS,
  SAMPLE_TEAM,
  seedSampleAccounts,
} from '../src/seed.ts';
import { rollbackRunner } from './helpers.ts';

const { withRollback, end } = rollbackRunner(inject('databaseUrl'));
afterAll(end);

describe('sample seed', () => {
  it('creates labelled sample users, each owning a personal organization', () =>
    withRollback(async (tx) => {
      const result = await seedSampleAccounts(tx);
      expect(result.created).toHaveLength(SAMPLE_ACCOUNTS.length);
      for (const account of SAMPLE_ACCOUNTS) {
        const [row] = await tx
          .select({
            name: users.name,
            email: users.email,
            role: memberships.role,
            kind: organizations.kind,
          })
          .from(users)
          .innerJoin(organizations, eq(organizations.personalOwnerUserId, users.id))
          .innerJoin(memberships, eq(memberships.organizationId, organizations.id))
          .where(eq(users.email, account.email));
        expect(row).toEqual({
          name: account.name,
          email: account.email,
          role: 'owner',
          kind: 'personal',
        });
        expect(row?.name.startsWith('Sample: ')).toBe(true);
        expect(row?.email.endsWith('@example.com')).toBe(true);
      }
    }));

  it('creates a labelled sample team organization with an owner and an editor', () =>
    withRollback(async (tx) => {
      const result = await seedSampleAccounts(tx);
      expect(result.teamCreated).toBe(true);
      const rows = await tx
        .select({ email: users.email, role: memberships.role, kind: organizations.kind })
        .from(organizations)
        .innerJoin(memberships, eq(memberships.organizationId, organizations.id))
        .innerJoin(users, eq(users.id, memberships.userId))
        .where(eq(organizations.name, SAMPLE_TEAM.name))
        .orderBy(memberships.role);
      expect(rows).toEqual([
        { email: SAMPLE_TEAM.editor, role: 'editor', kind: 'team' },
        { email: SAMPLE_TEAM.owner, role: 'owner', kind: 'team' },
      ]);
      // The membership rules run at commit; check them now.
      await tx.execute(sql`set constraints all immediate`);
    }));

  it('is safe to run twice', () =>
    withRollback(async (tx) => {
      await seedSampleAccounts(tx);
      const second = await seedSampleAccounts(tx);
      expect(second.created).toEqual([]);
      expect(second.teamCreated).toBe(false);
      expect(second.existing).toHaveLength(SAMPLE_ACCOUNTS.length);
      expect(await countSampleUsers(tx)).toBe(SAMPLE_ACCOUNTS.length);
    }));

  it('refuses a database that is not on this machine', async () => {
    await expect(
      runSeed('postgres://u:p@prod.abc.eu-west-1.rds.amazonaws.com:5432/db'),
    ).rejects.toThrow('non-local database');
  });
});
