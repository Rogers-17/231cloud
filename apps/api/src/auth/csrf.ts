import type { Request, RequestHandler } from 'express';
import { AppError } from '../errors.ts';
import type { AuthContext } from '../http/define-route.ts';
import { safeEqual } from './tokens.ts';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const csrfError = () =>
  new AppError(403, 'CSRF_FAILED', 'Refresh the page and try again.');

/**
 * First CSRF check, for every unsafe request: a browser on another site sends its own
 * `Origin` (or `Sec-Fetch-Site: cross-site`), so those are refused. Requests without
 * `Origin` (curl, server-to-server) pass here; signed-in routes also need the token.
 */
export function originCheck(appUrl: string): RequestHandler {
  const allowed = new URL(appUrl).origin;
  return (req, _res, next) => {
    if (!UNSAFE_METHODS.has(req.method)) {
      next();
      return;
    }
    const origin = req.headers.origin;
    const fetchSite = req.headers['sec-fetch-site'];
    if ((origin !== undefined && origin !== allowed) || fetchSite === 'cross-site') {
      next(csrfError());
      return;
    }
    next();
  };
}

/** Second check, on signed-in unsafe requests: `X-CSRF-Token` must match the session's token. */
export function csrfTokenValid(req: Request, auth: AuthContext): boolean {
  if (!UNSAFE_METHODS.has(req.method)) return true;
  const sent = req.headers['x-csrf-token'];
  return typeof sent === 'string' && safeEqual(sent, auth.csrfToken);
}
