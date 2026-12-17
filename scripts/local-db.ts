import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePassword, type LocalCluster } from '@231cloud/db/local-cluster';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = path.join(ROOT, '.data');
export const DEV_DATABASE = 'cloud231_dev';
export const DEV_PORT = 5433;
const CREDENTIALS_FILE = path.join(DATA_DIR, 'postgres-credentials.json');

/** The development cluster in `.data/postgres`. Creates its credentials file on first use. */
export async function devCluster(): Promise<{ cluster: LocalCluster; isNew: boolean }> {
  const base = {
    dataDir: path.join(DATA_DIR, 'postgres'),
    logFile: path.join(DATA_DIR, 'postgres.log'),
    port: DEV_PORT,
  };
  if (existsSync(CREDENTIALS_FILE)) {
    const saved = JSON.parse(await readFile(CREDENTIALS_FILE, 'utf8')) as {
      user: string;
      password: string;
    };
    return {
      cluster: { ...base, user: saved.user, password: saved.password },
      isNew: false,
    };
  }
  const cluster = { ...base, user: 'cloud231', password: generatePassword() };
  await writeFile(
    CREDENTIALS_FILE,
    JSON.stringify({ user: cluster.user, password: cluster.password }, null, 2),
    { mode: 0o600 },
  );
  return { cluster, isNew: true };
}

/**
 * Copies `.env.example` to `.env` if needed and fills an empty `DATABASE_URL=`. Never
 * overwrites a value that is already set.
 */
export async function ensureEnvDatabaseUrl(url: string): Promise<'written' | 'kept'> {
  const envFile = path.join(ROOT, '.env');
  const source = existsSync(envFile) ? envFile : path.join(ROOT, '.env.example');
  const text = await readFile(source, 'utf8');
  const line = /^DATABASE_URL=(.*)$/m.exec(text);
  if (line && line[1]?.split('#')[0]?.trim()) return 'kept';
  const next = line
    ? text.replace(/^DATABASE_URL=.*$/m, `DATABASE_URL=${url}`)
    : `${text.trimEnd()}\nDATABASE_URL=${url}\n`;
  await writeFile(envFile, next, 'utf8');
  return 'written';
}
