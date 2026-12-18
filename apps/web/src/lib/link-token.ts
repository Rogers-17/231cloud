/**
 * Email links carry their token in the URL fragment (`/verify-email#token=…`), which browsers
 * never send to a server, so it can't end up in logs or `Referer` headers. This reads it once
 * and removes it from the address bar and history straight away.
 */
export function takeLinkToken(): string | null {
  const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
  const token = new URLSearchParams(hash).get('token');
  if (hash) {
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}`,
    );
  }
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

let taken: { token: string | null } | null = null;

/** For `useSyncExternalStore`: the token is read from the address bar once per page load. */
export function linkTokenSnapshot(): string | null {
  taken ??= { token: takeLinkToken() };
  return taken.token;
}
