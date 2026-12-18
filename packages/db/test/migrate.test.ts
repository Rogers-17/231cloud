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

  it('creates the account, project and rate-limit tables and triggers', async () => {
    const tables = await pool.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' and table_name not like '%drizzle%' order by table_name",
    );
    expect(tables.rows.map((r) => r.table_name)).toEqual([
      'audit_logs',
      'email_tokens',
      'memberships',
      'organizations',
      'projects',
      'rate_limits',
      'sessions',
      'slug_reservations',
      'users',
    ]);
    const triggers = await pool.query<{ tgname: string }>(
      'select tgname from pg_trigger where not tgisinternal order by tgname',
    );
    expect(triggers.rows.map((r) => r.tgname)).toEqual([
      'audit_logs_append_only',
      'audit_logs_no_truncate',
      'memberships_rules',
      'memberships_set_updated_at',
      'organizations_rules',
      'organizations_set_updated_at',
      'projects_set_updated_at',
      'sessions_set_updated_at',
      'users_set_updated_at',
    ]);
  });

  it('keeps rate-limit counters out of the WAL (UNLOGGED)', async () => {
    const res = await pool.query<{ relpersistence: string }>(
      "select relpersistence from pg_class where oid = 'public.rate_limits'::regclass",
    );
    expect(res.rows[0]?.relpersistence).toBe('u');
  });

  it('is safe to run again (nothing pending)', async () => {
    await expect(runMigrations(inject('databaseUrl'))).resolves.toBeUndefined();
  });
});
