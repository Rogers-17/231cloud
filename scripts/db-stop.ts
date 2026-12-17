import { clusterStatus, stopCluster } from '@231cloud/db/local-cluster';
import { devCluster } from './local-db.ts';

const { cluster } = await devCluster();
if ((await clusterStatus(cluster)) !== 'running') {
  console.log('PostgreSQL is not running.');
} else {
  await stopCluster(cluster);
  console.log('PostgreSQL stopped.');
}
