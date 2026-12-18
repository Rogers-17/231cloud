import { safeNextPath, signInUrl } from './safe-next';

/** The API's session cookie (`apps/api/src/auth/cookies.ts`). Only its presence is checked here. */
export const SESSION_COOKIE = '__Host-sid';

/** Pages anyone can open. Every other page needs a session. */
export const PUBLIC_PATHS = new Set([
  '/',
  '/sign-in',
  '/sign-up',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/status',
  '/design',
]);

/** Pages a signed-in person doesn't need: they go to the dashboard instead. */
const SIGNED_OUT_PAGES = new Set(['/', '/sign-in', '/sign-up']);

export type RouteDecision = { kind: 'continue' } | { kind: 'redirect'; location: string };

/**
 * The optimistic check in `proxy.ts` (docs/ARCHITECTURE.md §3): it only looks at whether a
 * session cookie is present. The API decides whether the session is valid; a stale cookie
 * gets a 401 and is cleared, so it costs one extra redirect and can't loop.
 */
export function routeDecision(
  pathname: string,
  search: string,
  hasSession: boolean,
): RouteDecision {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (!hasSession && !PUBLIC_PATHS.has(path)) {
    return { kind: 'redirect', location: signInUrl(`${path}${search}`) };
  }
  if (hasSession && SIGNED_OUT_PAGES.has(path)) {
    const next = path === '/sign-in' ? new URLSearchParams(search).get('next') : null;
    return { kind: 'redirect', location: safeNextPath(next) };
  }
  return { kind: 'continue' };
}
