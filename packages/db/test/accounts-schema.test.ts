import { createHash, randomBytes } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, describe, expect, inject, it } from 'vitest';
import type { DbExecutor } from '../src/client.ts';
import { emailTokens } from '../src/schema/email-tokens.ts';
import { memberships } from '../src/schema/memberships.ts';
import { organizations } from '../src/schema/organizations.ts';
import { sessions } from '../src/schema/sessions.ts';
import { users } from '../src/schema/users.ts';
import { pgErrorCode, rollbackRunner } from './helpers.ts';

const { withRollback, end } = rollbackRunner(inject('databaseUrl'));
afterAll(end);

const UNIQUE = '23505';
const CHECK = '23514';
const RESTRICT = '23001'; // ON DELETE RESTRICT (restrict_violation)

const tokenHash = () => createHash('sha256').update(randomBytes(32)).digest();
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);

async function makeUser(
  tx: DbExecutor,
  email = `user-${randomBytes(4).toString('hex')}@example.com`,
) {
  const [user] = await tx
    .insert(users)
    .values({ email, name: 'Sample: Test User', passwordHash: '!test' })
    .returning();
  if (!user) throw new Error('no user');
  return user;
}

describe('users', () => {
  it('generates time-ordered UUID v7 keys', () =>
    withRollback(async (tx) => {
      const first = await makeUser(tx);
      const second = await makeUser(tx);
      expect(first.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-/);
      expect(second.id > first.id).toBe(true);
    }));

  it('applies defaults: Monrovia time zone, user role, active', () =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      expect(user).toMatchObject({
        timeZone: 'Africa/Monrovia',
        platformRole: 'user',
        status: 'active',
      });
    }));

  it('treats emails that differ only in case as the same account', () =>
    withRollback(async (tx) => {
      await makeUser(tx, 'kollie@example.com');
      expect(await pgErrorCode(tx, (sp) => makeUser(sp, 'Kollie@Example.COM'))).toBe(
        UNIQUE,
      );
    }));

  it.each([
    ['+231770000000', null],
    ['0770000000', CHECK],
    ['+231 77 000 0000', CHECK],
    ['+0231770000000', CHECK],
  ])('phone %s → %s', (phone, expected) =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.update(users).set({ phoneE164: phone }).where(eq(users.id, user.id)),
        ),
      ).toBe(expected);
    }),
  );

  it.each([
    ['platform_role', { platformRole: 'superuser' }],
    ['status', { status: 'deleted' }],
    ['name (empty)', { name: '' }],
    ['name (too long)', { name: 'x'.repeat(101) }],
  ])('rejects an invalid %s', (_label, values) =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp
            .update(users)
            .set(values as Partial<typeof users.$inferInsert>)
            .where(eq(users.id, user.id)),
        ),
      ).toBe(CHECK);
    }),
  );

  it('keeps updated_at current through the trigger, and created_at fixed', () =>
    withRollback(async (tx) => {
      const old = new Date('2026-01-01T00:00:00Z');
      const [user] = await tx
        .insert(users)
        .values({
          email: 'clock@example.com',
          name: 'Sample: Clock',
          passwordHash: '!test',
          createdAt: old,
          updatedAt: old,
        })
        .returning();
      const [updated] = await tx
        .update(users)
        .set({ name: 'Sample: Clock 2' })
        .where(eq(users.id, user?.id ?? ''))
        .returning();
      expect(updated?.createdAt).toEqual(old);
      expect(updated?.updatedAt.getTime()).toBeGreaterThan(old.getTime());
    }));
});

describe('organizations and memberships', () => {
  it('allows one personal organization per user', () =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      await tx
        .insert(organizations)
        .values({ name: 'Sample: One', kind: 'personal', personalOwnerUserId: user.id });
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(organizations).values({
            name: 'Sample: Two',
            kind: 'personal',
            personalOwnerUserId: user.id,
          }),
        ),
      ).toBe(UNIQUE);
    }));

  it('requires an owner on personal organizations and none on team organizations', () =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(organizations).values({ name: 'Sample: P', kind: 'personal' }),
        ),
      ).toBe(CHECK);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp
            .insert(organizations)
            .values({ name: 'Sample: T', kind: 'team', personalOwnerUserId: user.id }),
        ),
      ).toBe(CHECK);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(organizations).values({ name: 'Sample: Team', kind: 'team' }),
        ),
      ).toBeNull();
    }));

  it('stops a user joining the same organization twice, and rejects unknown roles', () =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      const [org] = await tx
        .insert(organizations)
        .values({ name: 'Sample: Team', kind: 'team' })
        .returning();
      const organizationId = org?.id ?? '';
      await tx
        .insert(memberships)
        .values({ organizationId, userId: user.id, role: 'owner' });
      expect(
        await pgErrorCode(tx, (sp) =>
          sp
            .insert(memberships)
            .values({ organizationId, userId: user.id, role: 'editor' }),
        ),
      ).toBe(UNIQUE);
      const other = await makeUser(tx);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp
            .insert(memberships)
            .values({ organizationId, userId: other.id, role: 'superuser' as 'owner' }),
        ),
      ).toBe(CHECK);
    }));
});

describe('sessions and email tokens', () => {
  it('stores only 32-byte unique token hashes', () =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      const hash = tokenHash();
      const base = {
        userId: user.id,
        expiresAt: inDays(14),
        absoluteExpiresAt: inDays(30),
      };
      await tx.insert(sessions).values({ ...base, tokenHash: hash });
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(sessions).values({ ...base, tokenHash: hash }),
        ),
      ).toBe(UNIQUE);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(sessions).values({ ...base, tokenHash: Buffer.from('raw-token') }),
        ),
      ).toBe(CHECK);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(emailTokens).values({
            userId: user.id,
            purpose: 'verify_email',
            email: user.email,
            tokenHash: randomBytes(16),
            expiresAt: inDays(1),
          }),
        ),
      ).toBe(CHECK);
    }));

  it('refuses an idle expiry later than the absolute expiry', () =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(sessions).values({
            userId: user.id,
            tokenHash: tokenHash(),
            expiresAt: inDays(31),
            absoluteExpiresAt: inDays(30),
          }),
        ),
      ).toBe(CHECK);
    }));

  it('rejects an unknown email token purpose', () =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      expect(
        await pgErrorCode(tx, (sp) =>
          sp.insert(emailTokens).values({
            userId: user.id,
            purpose: 'magic_link' as 'verify_email',
            email: user.email,
            tokenHash: tokenHash(),
            expiresAt: inDays(1),
          }),
        ),
      ).toBe(CHECK);
    }));
});

describe('deleting a user', () => {
  it('removes their sessions, email tokens and memberships', () =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      const [team] = await tx
        .insert(organizations)
        .values({ name: 'Sample: Team', kind: 'team' })
        .returning();
      await tx
        .insert(memberships)
        .values({ organizationId: team?.id ?? '', userId: user.id, role: 'editor' });
      await tx.insert(sessions).values({
        userId: user.id,
        tokenHash: tokenHash(),
        expiresAt: inDays(14),
        absoluteExpiresAt: inDays(30),
      });
      await tx.insert(emailTokens).values({
        userId: user.id,
        purpose: 'reset_password',
        email: user.email,
        tokenHash: tokenHash(),
        expiresAt: inDays(1),
      });

      await tx.delete(users).where(eq(users.id, user.id));

      const left = await tx.execute<{ n: number }>(sql`
        select (select count(*) from sessions where user_id = ${user.id})
             + (select count(*) from email_tokens where user_id = ${user.id})
             + (select count(*) from memberships where user_id = ${user.id}) as n`);
      expect(Number(left.rows[0]?.n)).toBe(0);
    }));

  it('is refused while the user still has a personal organization', () =>
    withRollback(async (tx) => {
      const user = await makeUser(tx);
      await tx
        .insert(organizations)
        .values({ name: 'Sample: Mine', kind: 'personal', personalOwnerUserId: user.id });
      expect(
        await pgErrorCode(tx, (sp) => sp.delete(users).where(eq(users.id, user.id))),
      ).toBe(RESTRICT);
    }));
});
