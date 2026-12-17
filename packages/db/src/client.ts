import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema/index.ts';

export type Schema = typeof schema;
export type Db = NodePgDatabase<Schema>;
/** The database or an open transaction: functions that accept either can be composed. */
export type DbExecutor = Db | Parameters<Parameters<Db['transaction']>[0]>[0];

export interface PoolOptions {
  max?: number;
  /** Called when an idle client errors (e.g. PostgreSQL restarted). Without it pg crashes. */
  onError?: (error: Error) => void;
}

export function createPool(connectionString: string, options: PoolOptions = {}): pg.Pool {
  const pool = new pg.Pool({
    connectionString,
    max: options.max ?? 10,
    connectionTimeoutMillis: 2_000,
    idleTimeoutMillis: 30_000,
    application_name: '231cloud',
  });
  pool.on('error', options.onError ?? (() => undefined));
  return pool;
}

export function createDb(client: pg.Pool | pg.PoolClient): Db {
  return drizzle({ client, schema, casing: 'snake_case' });
}
