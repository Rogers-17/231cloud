const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/** Throws unless `databaseUrl` points at this machine. Guards destructive local scripts. */
export function assertLocalDatabaseUrl(databaseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid URL');
  }
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(
      `Refusing to touch a non-local database (host "${url.hostname}"). This script is for local development only.`,
    );
  }
  return url;
}
