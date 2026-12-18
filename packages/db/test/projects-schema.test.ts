import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, inject, it } from 'vitest';
import type { DbExecutor } from '../src/client.ts';
import { isUniqueViolation, pgErrorCode as errorCodeOf } from '../src/errors.ts';
import { organizations } from '../src/schema/organizations.ts';
import { projects } from '../src/schema/projects.ts';
import { slugReservations } from '../src/schema/slug-reservations.ts';
import { pgErrorCode, rollbackRunner } from './helpers.ts';

const { withRollback, end } = rollbackRunner(inject('databaseUrl'));
afterAll(end);

const UNIQUE = '23505';
const CHECK = '23514';

async function makeOrganization(tx: DbExecutor) {
  const [org] = await tx
    .insert(organizations)
    .values({ name: 'Sample: Schema Team', kind: 'team' })
    .returning();
  if (!org) throw new Error('no organization');
  return org;
}

const slug = () => `s-${randomBytes(4).toString('hex')}`;

describe('projects', () => {
  it('defaults to draft and keeps slugs unique across organizations', () =>
    withRollback(async (tx) => {
      const a = await makeOrganization(tx);
      const b = await makeOrganization(tx);
      const shared = slug();
      const [project] = await tx
        .insert(projects)
        .values({ organizationId: a.id, name: 'Sample: A', slug: shared })
        .returning();
      expect(project?.status).toBe('draft');
      expect(
        await pgErrorCode(tx, (sp) =>
          sp
            .insert(projects)
            .values({ organizationId: b.id, name: 'Sample: B', slug: shared }),
        ),
      ).toBe(UNIQUE);
    }));

  it.each(['ab', 'Abc', '-abc', 'abc-', 'a--b', 'xn--abc', 'a b', 'a'.repeat(41)])(
    'refuses the slug %j at the database too',
    (bad) =>
      withRollback(async (tx) => {
        const org = await makeOrganization(tx);
        expect(
          await pgErrorCode(tx, (sp) =>
            sp
              .insert(projects)
              .values({ organizationId: org.id, name: 'Sample', slug: bad }),
          ),
        ).toBe(CHECK);
      }),
  );

  it('refuses empty or long names and unknown statuses', () =>
    withRollback(async (tx) => {
      const org = await makeOrganization(tx);
      for (const values of [
        { name: '', slug: slug() },
        { name: 'x'.repeat(61), slug: slug() },
        { name: 'Sample', slug: slug(), status: 'live' as never },
      ]) {
        expect(
          await pgErrorCode(tx, (sp) =>
            sp.insert(projects).values({ organizationId: org.id, ...values }),
          ),
        ).toBe(CHECK);
      }
    }));

  it('keeps updated_at current through the trigger', () =>
    withRollback(async (tx) => {
      const org = await makeOrganization(tx);
      const old = new Date('2026-01-01T00:00:00Z');
      const [project] = await tx
        .insert(projects)
        .values({
          organizationId: org.id,
          name: 'Sample',
          slug: slug(),
          createdAt: old,
          updatedAt: old,
        })
        .returning();
      const [updated] = await tx
        .update(projects)
        .set({ name: 'Sample 2' })
        .where(eq(projects.id, project?.id ?? ''))
        .returning();
      expect(updated?.updatedAt.getTime()).toBeGreaterThan(old.getTime());
    }));

  it('goes with its organization, but a held slug outlives it (nobody can reuse it)', () =>
    withRollback(async (tx) => {
      const org = await makeOrganization(tx);
      const held = slug();
      await tx
        .insert(projects)
        .values({ organizationId: org.id, name: 'Sample', slug: slug() });
      await tx.insert(slugReservations).values({
        slug: held,
        reason: 'held',
        organizationId: org.id,
        until: new Date(Date.now() + 86_400_000),
      });
      await tx.delete(organizations).where(eq(organizations.id, org.id));
      expect(
        await tx.select().from(projects).where(eq(projects.organizationId, org.id)),
      ).toEqual([]);
      const [reservation] = await tx
        .select()
        .from(slugReservations)
        .where(eq(slugReservations.slug, held));
      expect(reservation).toMatchObject({ reason: 'held', organizationId: null });
    }));
});

describe('slug_reservations', () => {
  it('requires an end date for a hold and allows a takedown without one', () =>
    withRollback(async (tx) => {
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(slugReservations).values({ slug: slug(), reason: 'held' }),
        ),
      ).toBe(CHECK);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(slugReservations).values({ slug: slug(), reason: 'takedown' }),
        ),
      ).toBeNull();
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(slugReservations).values({ slug: slug(), reason: 'other' as never }),
        ),
      ).toBe(CHECK);
    }));
});

describe('error helpers', () => {
  it('find the SQLSTATE and the constraint through Drizzle’s wrapper', () =>
    withRollback(async (tx) => {
      const org = await makeOrganization(tx);
      const shared = slug();
      await tx
        .insert(projects)
        .values({ organizationId: org.id, name: 'Sample', slug: shared });
      let caught: unknown;
      try {
        await tx.transaction(async (sp) => {
          await sp
            .insert(projects)
            .values({ organizationId: org.id, name: 'Sample', slug: shared });
        });
      } catch (error) {
        caught = error;
      }
      expect(errorCodeOf(caught)).toBe(UNIQUE);
      expect(isUniqueViolation(caught, 'projects_slug_key')).toBe(true);
      expect(isUniqueViolation(caught, 'some_other_key')).toBe(false);
      expect(errorCodeOf(new Error('plain'))).toBeUndefined();
    }));
});
