import { eq } from 'drizzle-orm';
import { createAccount } from './accounts.ts';
import { createDb, createPool, type DbExecutor } from './client.ts';
import { assertLocalDatabaseUrl } from './local-guard.ts';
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
 * accounts can't sign in (use `pnpm db:seed` data only to look at, or register a new account).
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
    const created = await db.transaction(async (tx) =>
      createAccount(tx, {
        email: account.email,
        name: account.name,
        passwordHash: UNUSABLE_PASSWORD_HASH,
        emailVerifiedAt: new Date(),
      }),
    );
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
