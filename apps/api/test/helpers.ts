import { pino } from 'pino';
import { createApp, type AppDeps } from '../src/app.ts';
import { memoryLimiterFactory } from '../src/rate-limit/limiter.ts';

export const silentLogger = pino({ level: 'silent' });

export const okChecks: AppDeps['health']['checks'] = {
  database: async () => {},
  jobs: async () => {},
};

/** An app with passing health checks and in-process rate limits, unless overridden. */
export function testApp(overrides: Partial<AppDeps> = {}) {
  return createApp({
    logger: silentLogger,
    health: { version: '0.1.0', checks: okChecks },
    limiterFactory: memoryLimiterFactory,
    ...overrides,
  });
}
