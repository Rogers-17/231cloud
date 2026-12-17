import { ConfigError } from '@231cloud/config/env';
import { createBoss } from '@231cloud/jobs/boss';
import { loadWorkerConfig, type WorkerConfig } from './config.ts';
import { registerHeartbeat } from './jobs/heartbeat.ts';
import { createLogger } from './logger.ts';

let config: WorkerConfig;
try {
  config = loadWorkerConfig();
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}

const logger = createLogger(config.LOG_LEVEL);
const boss = createBoss(config.DATABASE_URL, { instanceName: 'worker' });
boss.on('error', (err) => logger.error({ err }, 'pg-boss error'));

await boss.start({ attempts: 5 });
await registerHeartbeat(boss, logger);
logger.info('worker started');

let stopping = false;
async function shutdown(signal: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, 'worker stopping');
  try {
    await boss.stop({ graceful: true, timeout: 10_000 });
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'worker did not stop cleanly');
    process.exit(1);
  }
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
