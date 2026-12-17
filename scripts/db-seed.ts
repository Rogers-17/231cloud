import { runSeed } from '@231cloud/db/seed';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set. Run `pnpm db:start` first (it fills .env).');
  process.exit(1);
}

const { created, existing } = await runSeed(databaseUrl);
for (const email of created) console.log(`Created sample account ${email}`);
for (const email of existing) console.log(`Already present: ${email}`);
console.log('Sample accounts have no password yet (sign-in arrives in increment 1.5).');
