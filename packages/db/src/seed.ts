import { eq } from 'drizzle-orm';
import { createDb, createPool, type DbExecutor } from './client.ts';
import { assertLocalDatabaseUrl } from './local-guard.ts';
import { memberships } from './schema/memberships.ts';
import { organizations } from './schema/organizations.ts';
import { users } from './schema/users.ts';

/**
 * Sample accounts for local development. Clearly labelled ("Sample:" names) and on
 * `example.com`, a reserved domain that can't receive mail.
 */
export const SAMPLE_ACCOUNTS = [
  { email: 'kollie.cookshop@example.com', name: "Sample: Kollie's Cookshop" },
  { email: 'mamie.tailoring@example.com', name: "Sample: Mamie's Tailoring" },
  { email: 'monrovia.barbershop@example.com', name: 'Sample: Monrovia Barbershop' },
] as const;

/**
 * Argon2id hashes start with `$argon2id$`, so this value can never match a password: seed
 * accounts can't sign in until increment 1.5 gives them a development password.
 */
export const UNUSABLE_PASSWORD_HASH = '!no-password-set';

export interface SeedResult {
  created: string[];
  existing: string[];
}

/** Creates each sample user with a personal organization and owner membership. Idempotent. */
export async function seedSampleAccounts(db: DbExecutor): Promise<SeedResult> {
  const result: SeedResult = { created: [], existing: [] };
  for (const account of SAMPLE_ACCOUNTS) {
    const created = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          email: account.email,
          name: account.name,
          passwordHash: UNUSABLE_PASSWORD_HASH,
          emailVerifiedAt: new Date(),
        })
        .onConflictDoNothing({ target: users.email })
        .returning({ id: users.id });
      if (!user) return false;
      const [organization] = await tx
        .insert(organizations)
        .values({ name: account.name, kind: 'personal', personalOwnerUserId: user.id })
        .returning({ id: organizations.id });
      if (!organization) throw new Error('organization insert returned nothing');
      await tx
        .insert(memberships)
        .values({ organizationId: organization.id, userId: user.id, role: 'owner' });
      return true;
    });
    (created ? result.created : result.existing).push(account.email);
  }
  return result;
}

/** Seeds the database at `databaseUrl`, refusing anything that isn't on this machine. */
export async function runSeed(databaseUrl: string): Promise<SeedResult> {
  assertLocalDatabaseUrl(databaseUrl);
  const pool = createPool(databaseUrl, { max: 1 });
  try {
    return await seedSampleAccounts(createDb(pool));
  } finally {
    await pool.end();
  }
}

export async function countSampleUsers(db: DbExecutor): Promise<number> {
  let count = 0;
  for (const account of SAMPLE_ACCOUNTS) {
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, account.email));
    count += rows.length;
  }
  return count;
}
