import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, inject, it } from 'vitest';
import { createAccount } from '../src/accounts.ts';
import { createDb, createPool } from '../src/client.ts';
import { memberships } from '../src/schema/memberships.ts';
import { organizations } from '../src/schema/organizations.ts';
import { users } from '../src/schema/users.ts';
import {
  consumeEmailToken,
  expireEmailTokens,
  generateToken,
  hashToken,
  issueEmailToken,
} from '../src/tokens.ts';

const pool = createPool(inject('databaseUrl'), { max: 2 });
const db = createDb(pool);

afterAll(async () => {
  await pool.end();
});

const email = () => `acct-${randomUUID()}@example.com`;

describe('createAccount', () => {
  it('creates user, personal organization and owner membership together', async () => {
    const created = await db.transaction((tx) =>
      createAccount(tx, { email: email(), name: 'Sample: Ma Kebbeh', passwordHash: 'x' }),
    );
    expect(created).not.toBeNull();
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, created?.personalOrganizationId ?? ''));
    expect(org).toMatchObject({ name: 'Sample: Ma Kebbeh', kind: 'personal' });
    const rows = await db
      .select()
      .from(memberships)
      .where(eq(memberships.userId, created?.user.id ?? ''));
    expect(rows.map((m) => m.role)).toEqual(['owner']);
  });

  it('returns null and inserts nothing for a taken email (any case)', async () => {
    const address = email();
    await db.transaction((tx) =>
      createAccount(tx, { email: address, name: 'One', passwordHash: 'x' }),
    );
    const again = await db.transaction((tx) =>
      createAccount(tx, { email: address.toUpperCase(), name: 'Two', passwordHash: 'x' }),
    );
    expect(again).toBeNull();
    expect(await db.select().from(users).where(eq(users.email, address))).toHaveLength(1);
  });

  it('leaves nothing behind when the transaction fails', async () => {
    const address = email();
    await expect(
      db.transaction(async (tx) => {
        await createAccount(tx, {
          email: address,
          name: 'Rolled Back',
          passwordHash: 'x',
        });
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await db.select().from(users).where(eq(users.email, address))).toEqual([]);
  });
});

describe('email tokens', () => {
  async function user() {
    const created = await db.transaction((tx) =>
      createAccount(tx, { email: email(), name: 'Token User', passwordHash: 'x' }),
    );
    if (!created) throw new Error('exists');
    return created.user;
  }

  it('are 43-character base64url strings stored only as SHA-256', async () => {
    const token = generateToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashToken(token)).toHaveLength(32);
  });

  it('are single use and purpose-bound', async () => {
    const u = await user();
    const token = await issueEmailToken(db, {
      userId: u.id,
      purpose: 'verify_email',
      email: u.email,
    });
    expect(await consumeEmailToken(db, { token, purpose: 'reset_password' })).toBeNull();
    expect(await consumeEmailToken(db, { token, purpose: 'verify_email' })).toEqual({
      userId: u.id,
      email: u.email,
    });
    expect(await consumeEmailToken(db, { token, purpose: 'verify_email' })).toBeNull();
  });

  it('can all be expired at once', async () => {
    const u = await user();
    const token = await issueEmailToken(db, {
      userId: u.id,
      purpose: 'reset_password',
      email: u.email,
    });
    await expireEmailTokens(db, { userId: u.id, purpose: 'reset_password' });
    expect(await consumeEmailToken(db, { token, purpose: 'reset_password' })).toBeNull();
  });
});
