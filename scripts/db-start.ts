import { existsSync } from 'node:fs';
import {
  clusterStatus,
  clusterUrl,
  ensureDatabase,
  initCluster,
  startCluster,
} from '@231cloud/db/local-cluster';
import {
  DATA_DIR,
  DEV_DATABASE,
  devCluster,
  ensureEnvDatabaseUrl,
  ensureEnvSessionSecret,
} from './local-db.ts';
import { mkdir } from 'node:fs/promises';

await mkdir(DATA_DIR, { recursive: true });
const { cluster } = await devCluster();

if (!existsSync(cluster.dataDir)) {
  console.log(
    'Creating the local PostgreSQL cluster in .data/postgres (first run only)...',
  );
  await initCluster(cluster);
}

if ((await clusterStatus(cluster)) === 'running') {
  console.log(`PostgreSQL is already running on 127.0.0.1:${cluster.port}.`);
} else {
  await startCluster(cluster);
  console.log(
    `PostgreSQL started on 127.0.0.1:${cluster.port} (log: .data/postgres.log).`,
  );
}

await ensureDatabase(cluster, DEV_DATABASE);
const env = await ensureEnvDatabaseUrl(clusterUrl(cluster, DEV_DATABASE));
if (env === 'written') console.log('Wrote DATABASE_URL to .env.');
if ((await ensureEnvSessionSecret()) === 'written') {
  console.log(
    'Wrote a random SESSION_SECRET to .env. Restart running servers to use it.',
  );
}
