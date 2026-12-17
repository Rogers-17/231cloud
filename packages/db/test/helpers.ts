import { createDb, createPool, type DbExecutor } from '../src/client.ts';

class Rollback extends Error {}

/** A pool and a runner that executes each test in a transaction that is always rolled back. */
export function rollbackRunner(databaseUrl: string) {
  const pool = createPool(databaseUrl, { max: 4 });
  const db = createDb(pool);

  async function withRollback(fn: (tx: DbExecutor) => Promise<void>): Promise<void> {
    try {
      await db.transaction(async (tx) => {
        await fn(tx);
        throw new Rollback();
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }
  }

  return { pool, withRollback, end: () => pool.end() };
}

/**
 * Runs `fn` in a savepoint and returns the PostgreSQL error code it failed with
 * (e.g. 23505 unique, 23514 check, 23503 foreign key), or null if it succeeded. The
 * savepoint keeps the surrounding test transaction usable.
 */
export async function pgErrorCode(
  tx: DbExecutor,
  fn: (sp: DbExecutor) => Promise<unknown>,
): Promise<string | null> {
  try {
    await tx.transaction(async (sp) => {
      await fn(sp);
    });
    return null;
  } catch (error) {
    const cause = (error as { cause?: { code?: string } }).cause;
    return cause?.code ?? (error as { code?: string }).code ?? 'unknown';
  }
}
