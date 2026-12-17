import { sql } from 'drizzle-orm';
import type pg from 'pg';
import { fromDrizzle, PgBoss, type ConstructorOptions, type Db } from 'pg-boss';

/** What the API needs from pg-boss: enqueue only (it never works jobs). */
export type JobSender = Pick<PgBoss, 'send'>;
import { QUEUE_OPTIONS } from './queues.ts';

export const JOBS_SCHEMA = 'pgboss';

export function createBoss(
  connectionString: string,
  options: Omit<ConstructorOptions, 'connectionString' | 'schema'> = {},
): PgBoss {
  return new PgBoss({
    connectionString,
    schema: JOBS_SCHEMA,
    application_name: '231cloud-jobs',
    ...options,
  });
}

/** Installs or upgrades the pg-boss schema and creates every queue. Used by `db:migrate`. */
export async function installJobs(connectionString: string): Promise<void> {
  const boss = createBoss(connectionString, {
    supervise: false,
    schedule: false,
    registerInstance: false,
  });
  await boss.start();
  try {
    for (const { name, options } of QUEUE_OPTIONS) {
      if (await boss.getQueue(name)) {
        // Policy, dead letter and max delay are fixed at creation; the rest can change.
        const {
          policy: _p,
          deadLetter: _d,
          retryDelayMax: _m,
          heartbeatSeconds: _h,
          partition: _x,
          ...rest
        } = options;
        // pg-boss refuses an update with nothing in it (e.g. the heartbeat queue).
        if (Object.keys(rest).length > 0) await boss.updateQueue(name, rest);
      } else {
        await boss.createQueue(name, options);
      }
    }
  } finally {
    await boss.stop({ graceful: false });
  }
}

/** True when the pg-boss schema exists (health check; doesn't start pg-boss). */
export async function jobsInstalled(pool: pg.Pool): Promise<boolean> {
  const result = await pool.query<{ ok: boolean }>(
    `select to_regclass('${JOBS_SCHEMA}.version') is not null as ok`,
  );
  return result.rows[0]?.ok === true;
}

/**
 * Lets `boss.send(..., { db: jobsDb(tx) })` enqueue inside a Drizzle transaction: the job
 * exists only if the transaction commits (docs/ARCHITECTURE.md §7).
 */
export function jobsDb(tx: Parameters<typeof fromDrizzle>[0]): Db {
  return fromDrizzle(tx, sql);
}
