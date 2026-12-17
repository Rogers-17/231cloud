import { afterAll, describe, expect, inject, it } from 'vitest';
import { createPool } from '../src/client.ts';
import { runMigrations } from '../src/migrate.ts';

const pool = createPool(inject('databaseUrl'));

afterAll(async () => {
  await pool.end();
});

describe('migrations', () => {
  it('installs the citext and pgcrypto extensions', async () => {
    const result = await pool.query<{ extname: string }>(
      "select extname from pg_extension where extname in ('citext', 'pgcrypto') order by extname",
    );
    expect(result.rows.map((r) => r.extname)).toEqual(['citext', 'pgcrypto']);
  });

  it('is safe to run again (nothing pending)', async () => {
    await expect(runMigrations(inject('databaseUrl'))).resolves.toBeUndefined();
  });
});
