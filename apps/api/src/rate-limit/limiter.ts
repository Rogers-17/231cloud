import type pg from 'pg';
import {
  RateLimiterMemory,
  RateLimiterPostgres,
  type RateLimiterAbstract,
} from 'rate-limiter-flexible';

export interface LimitSpec {
  /** Unique per limit, e.g. `api-ip` or `auth-sign-in-email`. Prefixes the stored key. */
  name: string;
  points: number;
  durationSeconds: number;
}

/** A limit that blocks for `blockSeconds` once its points are used up (sign-in failures). */
export interface BlockingLimitSpec extends LimitSpec {
  blockSeconds?: number;
}

export type LimiterFactory = (spec: LimitSpec) => RateLimiterAbstract;

/** Table created by migration 0003 (UNLOGGED: counters may reset after a crash, nothing else). */
export const RATE_LIMIT_TABLE = 'rate_limits';

function memoryLimiter(spec: LimitSpec): RateLimiterMemory {
  return new RateLimiterMemory({
    keyPrefix: spec.name,
    points: spec.points,
    duration: spec.durationSeconds,
  });
}

/**
 * Counters shared by every API instance through PostgreSQL (X-08: no Redis). If the
 * database can't be reached, an in-memory limiter in this process takes over, so a
 * database outage neither crashes requests nor lifts the limits.
 */
export function postgresLimiterFactory(pool: pg.Pool): LimiterFactory {
  return (spec) =>
    new RateLimiterPostgres({
      storeClient: pool,
      storeType: 'pool',
      tableName: RATE_LIMIT_TABLE,
      tableCreated: true,
      clearExpiredByTimeout: true,
      keyPrefix: spec.name,
      points: spec.points,
      duration: spec.durationSeconds,
      insuranceLimiter: memoryLimiter(spec),
    });
}

/** Process-local limits, for tests and tools. */
export const memoryLimiterFactory: LimiterFactory = memoryLimiter;
