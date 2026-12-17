import { and, eq, inArray } from 'drizzle-orm';
import { createAccount } from './accounts.ts';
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

/** A sample team organization (for the 1.8 organization switcher): owner + editor. */
export const SAMPLE_TEAM = {
  name: 'Sample: Paynesville Youth Choir',
  owner: 'kollie.cookshop@example.com',
  editor: 'mamie.tailoring@example.com',
} as const;

/**
 * Argon2id hashes start with `$argon2id$`, so this value can never match a password: seed
 * accounts can't sign in (use `pnpm db:seed` data only to look at, or register a new account).
 */
export const UNUSABLE_PASSWORD_HASH = '!no-password-set';

export interface SeedResult {
  created: string[];
  existing: string[];
  /** True when the sample team organization was created by this run. */
  teamCreated: boolean;
}

/**
 * Creates each sample user with a personal organization and owner membership, then the
 * sample team organization. Idempotent.
 */
export async function seedSampleAccounts(db: DbExecutor): Promise<SeedResult> {
  const result: SeedResult = { created: [], existing: [], teamCreated: false };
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
  result.teamCreated = await seedSampleTeam(db);
  return result;
}

async function seedSampleTeam(db: DbExecutor): Promise<boolean> {
  const [existing] = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(and(eq(organizations.kind, 'team'), eq(organizations.name, SAMPLE_TEAM.name)));
  if (existing) return false;
  return db.transaction(async (tx) => {
    const people = await tx
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(inArray(users.email, [SAMPLE_TEAM.owner, SAMPLE_TEAM.editor]));
    const idOf = (email: string) => {
      const person = people.find((p) => p.email === email);
      if (!person) throw new Error(`sample user ${email} is missing`);
      return person.id;
    };
    const [team] = await tx
      .insert(organizations)
      .values({ name: SAMPLE_TEAM.name, kind: 'team' })
      .returning({ id: organizations.id });
    if (!team) throw new Error('organization insert returned nothing');
    await tx.insert(memberships).values([
      { organizationId: team.id, userId: idOf(SAMPLE_TEAM.owner), role: 'owner' },
      { organizationId: team.id, userId: idOf(SAMPLE_TEAM.editor), role: 'editor' },
    ]);
    return true;
  });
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
