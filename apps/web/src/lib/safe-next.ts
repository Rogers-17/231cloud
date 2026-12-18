/** Where people go after signing in when there's no (usable) `next` parameter. */
export const DEFAULT_AFTER_SIGN_IN = '/dashboard';

const AUTH_PAGES = new Set([
  '/sign-in',
  '/sign-up',
  '/forgot-password',
  '/reset-password',
]);

/**
 * Checks a `next` redirect target so sign-in can't be used to send people to another site
 * (open redirect). Only a path on this site is accepted: it must start with a single `/`,
 * contain no backslash or control character, and still be on our origin once parsed.
 * Everything else, and the sign-in pages themselves, falls back to the dashboard.
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || value.length > 2048) return DEFAULT_AFTER_SIGN_IN;
  if (!value.startsWith('/') || value.startsWith('//')) return DEFAULT_AFTER_SIGN_IN;
  // Browsers treat `\` as `/` and drop tabs and newlines, so `/\evil.example` or
  // `/\t/evil.example` would become `//evil.example`.
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return DEFAULT_AFTER_SIGN_IN;
  const base = 'https://app.invalid';
  let url: URL;
  try {
    url = new URL(value, base);
  } catch {
    return DEFAULT_AFTER_SIGN_IN;
  }
  if (url.origin !== base || AUTH_PAGES.has(url.pathname)) return DEFAULT_AFTER_SIGN_IN;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** `/sign-in?next=…` for the page the person was trying to open. */
export function signInUrl(pathWithSearch: string): string {
  const next = safeNextPath(pathWithSearch);
  return next === DEFAULT_AFTER_SIGN_IN
    ? '/sign-in'
    : `/sign-in?next=${encodeURIComponent(next)}`;
}
