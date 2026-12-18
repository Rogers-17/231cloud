import { createDb, createPool } from '@231cloud/db/client';
import { createBoss, jobsInstalled } from '@231cloud/jobs/boss';
import { ConfigError } from '@231cloud/config/env';
import pkg from '../package.json' with { type: 'json' };
import { createApp } from './app.ts';
import { loadApiConfig, type ApiConfig } from './config.ts';
import { createLogger } from './logger.ts';
import { postgresLimiterFactory } from './rate-limit/limiter.ts';

let config: ApiConfig;
try {
  config = loadApiConfig();
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}

const logger = createLogger(config.LOG_LEVEL);
const pool = createPool(config.DATABASE_URL, {
  onError: (err) => logger.warn({ err }, 'idle database client error'),
});

// Sends jobs only: no scheduler, supervisor or workers in the API process.
const boss = createBoss(config.DATABASE_URL, {
  supervise: false,
  schedule: false,
  registerInstance: false,
  max: 2,
});
boss.on('error', (err) => logger.warn({ err }, 'pg-boss error'));
await boss.start();

const { app } = createApp({
  logger,
  db: createDb(pool),
  jobs: boss,
  sessionSecret: config.SESSION_SECRET,
  appUrl: config.APP_URL,
  sitesDomain: config.SITES_DOMAIN,
  limiterFactory: postgresLimiterFactory(pool),
  trustProxyHops: config.TRUST_PROXY_HOPS,
  exposeOpenApi: config.NODE_ENV !== 'production',
  health: {
    version: pkg.version,
    checks: {
      database: async () => {
        await pool.query('select 1');
      },
      jobs: async () => {
        if (!(await jobsInstalled(pool))) throw new Error('pg-boss schema missing');
      },
    },
  },
});

const server = app.listen(config.API_PORT, config.API_HOST, () => {
  logger.info(
    { host: config.API_HOST, port: config.API_PORT, env: config.NODE_ENV },
    'api listening',
  );
});
// Keep idle connections open longer than whatever sits in front (the Next.js proxy locally,
// the load balancer's 60 s idle timeout in AWS). Otherwise the proxy can reuse a connection
// the API is closing at that moment, and the request fails with ECONNRESET.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

let stopping = false;
function shutdown(signal: string): void {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, 'api stopping');
  server.close(() => {
    void boss
      .stop({ graceful: false })
      .then(() => pool.end())
      .finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
