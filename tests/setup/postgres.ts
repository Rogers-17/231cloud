import { mkdtemp, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { TestProject } from 'vitest/node';
import {
  clusterUrl,
  ensureDatabase,
  generatePassword,
  initCluster,
  startCluster,
  stopCluster,
  type LocalCluster,
} from '@231cloud/db/local-cluster';
import { runMigrations } from '@231cloud/db/migrate';
import { installJobs } from '@231cloud/jobs/boss';
import type {} from '../provided-context.d.ts';

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() =>
        typeof address === 'object' && address
          ? resolve(address.port)
          : reject(new Error('no port')),
      );
    });
  });
}

/**
 * Starts a throwaway PostgreSQL for the whole test run (no Docker), migrated and with
 * pg-boss installed, and removes it afterwards. The development database is never touched.
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const root = await mkdtemp(path.join(os.tmpdir(), '231cloud-test-pg-'));
  const cluster: LocalCluster = {
    dataDir: path.join(root, 'data'),
    logFile: path.join(root, 'postgres.log'),
    port: await freePort(),
    user: 'cloud231_test',
    password: generatePassword(),
  };
  const teardown = async () => {
    await stopCluster(cluster).catch(() => undefined);
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  };
  try {
    await initCluster(cluster);
    await startCluster(cluster);
    await ensureDatabase(cluster, 'cloud231_test');
    const databaseUrl = clusterUrl(cluster, 'cloud231_test');
    await runMigrations(databaseUrl);
    await installJobs(databaseUrl);
    project.provide('databaseUrl', databaseUrl);
  } catch (error) {
    await teardown();
    throw error;
  }
  return teardown;
}
