import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { getPostgresBinaries } from './binaries.ts';

/**
 * A PostgreSQL cluster on this machine, run with PostgreSQL's own `initdb` and `pg_ctl`
 * (binaries from the `embedded-postgres` npm package). No Docker, no installer (X-09).
 * `pg_ctl` runs the server in the background, so it keeps running after the script exits.
 */
export interface LocalCluster {
  dataDir: string;
  logFile: string;
  port: number;
  user: string;
  password: string;
}

interface RunResult {
  code: number;
  output: string;
}

/**
 * Waits for `exit`, not `close`: on Windows the started server inherits pg_ctl's pipes, so
 * `close` would never fire. Output goes to the log file, not to pipes.
 */
function run(file: string, args: string[]): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString('utf8')));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString('utf8')));
    child.on('error', reject);
    child.on('exit', (code) => {
      child.stdout.destroy();
      child.stderr.destroy();
      resolve({ code: code ?? 1, output: output.trim() });
    });
  });
}

export function generatePassword(): string {
  return randomBytes(24).toString('base64url');
}

/** Creates the data directory with `initdb` (UTF-8, password auth for every connection). */
export async function initCluster(cluster: LocalCluster): Promise<void> {
  const { initdb } = await getPostgresBinaries();
  await mkdir(path.dirname(cluster.dataDir), { recursive: true });
  const pwfile = path.join(tmpdir(), `231cloud-pg-${randomBytes(6).toString('hex')}`);
  await writeFile(pwfile, `${cluster.password}\n`, { mode: 0o600 });
  try {
    const result = await run(initdb, [
      `--pgdata=${cluster.dataDir}`,
      `--username=${cluster.user}`,
      `--pwfile=${pwfile}`,
      '--auth=scram-sha-256',
      '--encoding=UTF8',
      '--no-locale',
    ]);
    if (result.code !== 0) throw new Error(`initdb failed:\n${result.output}`);
  } finally {
    await rm(pwfile, { force: true });
  }
}

/** Starts the server on 127.0.0.1 only and waits until it accepts connections. */
export async function startCluster(cluster: LocalCluster): Promise<void> {
  const { pg_ctl } = await getPostgresBinaries();
  const result = await run(pg_ctl, [
    'start',
    '-D',
    cluster.dataDir,
    '-l',
    cluster.logFile,
    '-w',
    '-t',
    '60',
    '-o',
    `-p ${cluster.port} -h 127.0.0.1`,
  ]);
  if (result.code !== 0) {
    throw new Error(
      `PostgreSQL did not start (see ${cluster.logFile}):\n${result.output}`,
    );
  }
}

export async function stopCluster(cluster: Pick<LocalCluster, 'dataDir'>): Promise<void> {
  const { pg_ctl } = await getPostgresBinaries();
  const result = await run(pg_ctl, [
    'stop',
    '-D',
    cluster.dataDir,
    '-m',
    'fast',
    '-w',
    '-t',
    '60',
  ]);
  if (
    result.code !== 0 &&
    !/not running|No such file|does not exist/i.test(result.output)
  ) {
    throw new Error(`PostgreSQL did not stop:\n${result.output}`);
  }
}

/** `running`, `stopped`, or `missing` (no data directory yet). */
export async function clusterStatus(
  cluster: Pick<LocalCluster, 'dataDir'>,
): Promise<'running' | 'stopped' | 'missing'> {
  const { pg_ctl } = await getPostgresBinaries();
  const result = await run(pg_ctl, ['status', '-D', cluster.dataDir]);
  if (result.code === 0) return 'running';
  if (result.code === 4) return 'missing';
  return 'stopped';
}

export function clusterUrl(cluster: LocalCluster, database: string): string {
  const user = encodeURIComponent(cluster.user);
  const password = encodeURIComponent(cluster.password);
  return `postgres://${user}:${password}@127.0.0.1:${cluster.port}/${database}`;
}

const DATABASE_NAME = /^[a-z_][a-z0-9_]{0,62}$/;

/** Creates `database` if it doesn't exist yet. */
export async function ensureDatabase(
  cluster: LocalCluster,
  database: string,
): Promise<void> {
  if (!DATABASE_NAME.test(database))
    throw new Error(`Invalid database name "${database}"`);
  const client = new pg.Client({ connectionString: clusterUrl(cluster, 'postgres') });
  await client.connect();
  try {
    const found = await client.query('select 1 from pg_database where datname = $1', [
      database,
    ]);
    if (found.rowCount === 0) await client.query(`create database "${database}"`);
  } finally {
    await client.end();
  }
}

export async function dropDatabase(
  cluster: LocalCluster,
  database: string,
): Promise<void> {
  if (!DATABASE_NAME.test(database))
    throw new Error(`Invalid database name "${database}"`);
  const client = new pg.Client({ connectionString: clusterUrl(cluster, 'postgres') });
  await client.connect();
  try {
    await client.query(`drop database if exists "${database}" with (force)`);
  } finally {
    await client.end();
  }
}
