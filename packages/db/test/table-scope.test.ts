import { afterAll, describe, expect, inject, it } from 'vitest';
import { createPool } from '../src/client.ts';
import { GLOBAL_TABLES, TENANT_TABLES } from '../src/tenant.ts';

const pool = createPool(inject('databaseUrl'));
afterAll(async () => {
  await pool.end();
});

describe('table classification (docs/CONVENTIONS.md §4)', () => {
  it('lists every table as tenant-owned or global, never both', async () => {
    const { rows } = await pool.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name",
    );
    const tables = rows.map((r) => r.table_name);
    expect(tables.length).toBeGreaterThan(0);
    const unclassified = tables.filter(
      (t) => !TENANT_TABLES.includes(t) && !(t in GLOBAL_TABLES),
    );
    expect(unclassified, 'add new tables to TENANT_TABLES or GLOBAL_TABLES').toEqual([]);
    expect(TENANT_TABLES.filter((t) => t in GLOBAL_TABLES)).toEqual([]);
    const missing = [...TENANT_TABLES, ...Object.keys(GLOBAL_TABLES)].filter(
      (t) => !tables.includes(t),
    );
    expect(missing, 'listed tables that no longer exist').toEqual([]);
  });

  it('gives every tenant-owned table a NOT NULL, indexed organization_id', async () => {
    for (const table of TENANT_TABLES) {
      const column = await pool.query<{ is_nullable: string }>(
        "select is_nullable from information_schema.columns where table_schema = 'public' and table_name = $1 and column_name = 'organization_id'",
        [table],
      );
      expect(column.rows[0]?.is_nullable, `${table}.organization_id`).toBe('NO');
      const index = await pool.query(
        `select 1 from pg_index i
           join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
          where i.indrelid = $1::regclass and a.attname = 'organization_id'`,
        [`public.${table}`],
      );
      expect(
        index.rowCount,
        `index leading with ${table}.organization_id`,
      ).toBeGreaterThan(0);
    }
  });
});
