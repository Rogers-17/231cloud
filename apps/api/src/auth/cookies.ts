import { parseCookie, stringifySetCookie } from 'cookie';
import type { Request, Response } from 'express';

/**
 * `__Host-` prefix: the browser only accepts it with Secure, Path=/ and no Domain, so no
 * subdomain (and no customer site) can set or overwrite it.
 */
export const SESSION_COOKIE = '__Host-sid';

export function readSessionToken(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  const value = parseCookie(header)[SESSION_COOKIE];
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
}

/** `maxAgeSeconds`: until the session's hard limit (30 days for a new session). */
export function setSessionCookie(
  res: Response,
  token: string,
  maxAgeSeconds: number,
): void {
  res.append(
    'Set-Cookie',
    stringifySetCookie({
      name: SESSION_COOKIE,
      value: token,
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: Math.max(0, Math.floor(maxAgeSeconds)),
    }),
  );
}

export function clearSessionCookie(res: Response): void {
  res.append(
    'Set-Cookie',
    stringifySetCookie({
      name: SESSION_COOKIE,
      value: '',
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    }),
  );
}
