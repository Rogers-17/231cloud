import { assertLocalDatabaseUrl } from '@231cloud/db/local-guard';
import { dropDatabase, ensureDatabase } from '@231cloud/db/local-cluster';
import { DEV_DATABASE, DEV_PORT, devCluster } from './local-db.ts';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}
const url = assertLocalDatabaseUrl(databaseUrl);
if (Number(url.port) !== DEV_PORT || url.pathname !== `/${DEV_DATABASE}`) {
  console.error(`Refusing: db:reset only resets ${DEV_DATABASE} on port ${DEV_PORT}.`);
  process.exit(1);
}

const { cluster } = await devCluster();
await dropDatabase(cluster, DEV_DATABASE);
await ensureDatabase(cluster, DEV_DATABASE);
console.log(`Database ${DEV_DATABASE} recreated. Run \`pnpm db:migrate\` next.`);
