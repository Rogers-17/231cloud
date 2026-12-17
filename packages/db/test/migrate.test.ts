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

  it('creates the account tables and triggers', async () => {
    const tables = await pool.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' and table_name not like '%drizzle%' order by table_name",
    );
    expect(tables.rows.map((r) => r.table_name)).toEqual([
      'audit_logs',
      'email_tokens',
      'memberships',
      'organizations',
      'sessions',
      'users',
    ]);
    const triggers = await pool.query<{ tgname: string }>(
      'select tgname from pg_trigger where not tgisinternal order by tgname',
    );
    expect(triggers.rows.map((r) => r.tgname)).toEqual([
      'audit_logs_append_only',
      'audit_logs_no_truncate',
      'memberships_set_updated_at',
      'organizations_set_updated_at',
      'sessions_set_updated_at',
      'users_set_updated_at',
    ]);
  });

  it('is safe to run again (nothing pending)', async () => {
    await expect(runMigrations(inject('databaseUrl'))).resolves.toBeUndefined();
  });
});
