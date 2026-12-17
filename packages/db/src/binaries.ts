import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export interface PostgresBinaries {
  postgres: string;
  pg_ctl: string;
  initdb: string;
}

/** Paths of the PostgreSQL binaries shipped by the `@embedded-postgres/<platform>` package. */
export async function getPostgresBinaries(): Promise<PostgresBinaries> {
  // The platform package is a dependency of embedded-postgres, so resolve it from there.
  const fromHere = createRequire(import.meta.url);
  const require = createRequire(fromHere.resolve('embedded-postgres'));
  const platform = process.platform === 'win32' ? 'windows' : process.platform;
  const entry = require.resolve(`@embedded-postgres/${platform}-${process.arch}`);
  const mod = (await import(pathToFileURL(entry).href)) as Partial<PostgresBinaries> & {
    default?: PostgresBinaries;
  };
  const bins = mod.default ?? (mod as PostgresBinaries);
  if (!bins.pg_ctl || !bins.initdb) {
    throw new Error(`No PostgreSQL binaries for ${process.platform}-${process.arch}`);
  }
  return bins;
}
