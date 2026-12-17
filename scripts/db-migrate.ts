import { runMigrations } from '@231cloud/db/migrate';
import { installJobs } from '@231cloud/jobs/boss';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set. Run `pnpm db:start` first (it fills .env).');
  process.exit(1);
}

await runMigrations(databaseUrl);
console.log('Drizzle migrations applied.');
await installJobs(databaseUrl);
console.log('pg-boss schema and queues ready.');
