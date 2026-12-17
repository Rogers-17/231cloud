import { clusterStatus } from '@231cloud/db/local-cluster';
import { devCluster } from './local-db.ts';

const { cluster } = await devCluster();
const status = await clusterStatus(cluster);
const messages = {
  running: `PostgreSQL is running on 127.0.0.1:${cluster.port}.`,
  stopped: 'PostgreSQL is stopped. Start it with `pnpm db:start`.',
  missing: 'No local cluster yet. Create it with `pnpm db:start`.',
};
console.log(messages[status]);
process.exitCode = status === 'running' ? 0 : 1;
