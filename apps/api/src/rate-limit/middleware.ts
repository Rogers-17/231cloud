import type { Request, RequestHandler, Response } from 'express';
import { RateLimiterRes } from 'rate-limiter-flexible';
import { AppError } from '../errors.ts';
import type { LimiterFactory, LimitSpec } from './limiter.ts';

export interface RateLimitOptions extends LimitSpec {
  /** What to count by. Default: client IP (see TRUST_PROXY_HOPS). */
  key?: (req: Request) => string;
  /** Requests for which this limit doesn't apply. */
  skip?: (req: Request) => boolean;
}

function setHeaders(res: Response, limit: number, state: RateLimiterRes): number {
  const resetSeconds = Math.max(1, Math.ceil(state.msBeforeNext / 1000));
  res.setHeader('RateLimit-Limit', String(limit));
  res.setHeader('RateLimit-Remaining', String(Math.max(0, state.remainingPoints)));
  res.setHeader('RateLimit-Reset', String(resetSeconds));
  return resetSeconds;
}

/**
 * Counts requests per key; over the limit answers 429 RATE_LIMITED with `Retry-After`.
 * In Liberia many mobile customers share one IP (carrier-grade NAT): keep per-IP limits
 * generous and put strict limits on accounts or email addresses (docs/SECURITY.md §2.3).
 */
export function rateLimit(
  factory: LimiterFactory,
  options: RateLimitOptions,
): RequestHandler {
  const limiter = factory(options);
  const keyOf = options.key ?? ((req: Request) => req.ip ?? 'unknown');

  return async (req, res, next) => {
    if (options.skip?.(req)) {
      next();
      return;
    }
    try {
      const state = await limiter.consume(keyOf(req));
      setHeaders(res, options.points, state);
      next();
    } catch (rejection) {
      if (!(rejection instanceof RateLimiterRes)) {
        next(rejection);
        return;
      }
      const seconds = setHeaders(res, options.points, rejection);
      res.setHeader('Retry-After', String(seconds));
      next(
        new AppError(
          429,
          'RATE_LIMITED',
          `Too many requests. Try again in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`,
        ),
      );
    }
  };
}
