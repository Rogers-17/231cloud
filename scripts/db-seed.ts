import { runSeed, SAMPLE_TEAM } from '@231cloud/db/seed';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set. Run `pnpm db:start` first (it fills .env).');
  process.exit(1);
}

const { created, existing, teamCreated } = await runSeed(databaseUrl);
for (const email of created) console.log(`Created sample account ${email}`);
for (const email of existing) console.log(`Already present: ${email}`);
console.log(
  teamCreated
    ? `Created sample team organization "${SAMPLE_TEAM.name}"`
    : `Already present: sample team organization "${SAMPLE_TEAM.name}"`,
);
console.log(
  'Sample accounts have no password and cannot sign in: register your own account to try the API.',
);
