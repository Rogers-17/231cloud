import type { Request, Response } from 'express';
import type { Logger } from 'pino';
import { readSessionToken } from '../auth/cookies.ts';

/** What services need to know about the caller, without seeing Express objects. */
export interface RequestInfo {
  ip: string | null;
  userAgent: string | null;
  requestId: string | null;
  /** The session cookie token, if one was sent (sign-in rotation). */
  cookieToken: string | undefined;
  log: Pick<Logger, 'info' | 'warn'>;
}

export function requestInfo(req: Request, res: Response): RequestInfo {
  const ua = req.headers['user-agent'];
  return {
    ip: req.ip ?? null,
    userAgent: typeof ua === 'string' ? ua.slice(0, 512) : null,
    requestId: typeof res.locals.requestId === 'string' ? res.locals.requestId : null,
    cookieToken: readSessionToken(req),
    log: req.log,
  };
}
