import { RateLimiterRes, type RateLimiterAbstract } from 'rate-limiter-flexible';
import { AppError } from '../errors.ts';
import type { BlockingLimitSpec, LimiterFactory } from './limiter.ts';

/** "15 minutes", "1 hour", "45 seconds": for 429 messages. */
export function humanDuration(seconds: number): string {
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (seconds < 60) return unit(Math.max(1, Math.ceil(seconds)), 'second');
  if (seconds < 3600) return unit(Math.ceil(seconds / 60), 'minute');
  return unit(Math.ceil(seconds / 3600), 'hour');
}

export function tooManyAttempts(seconds: number): AppError {
  const wait = Math.max(1, Math.ceil(seconds));
  return new AppError(
    429,
    'RATE_LIMITED',
    `Too many attempts. Try again in ${humanDuration(wait)}.`,
    undefined,
    {
      'Retry-After': String(wait),
    },
  );
}

/**
 * A named limit used by services: `take` counts an attempt and refuses when over;
 * `check`/`fail`/`clear` count only failures (sign-in), so a correct password resets it.
 */
export class Guard {
  private readonly limiter: RateLimiterAbstract;
  private readonly spec: BlockingLimitSpec;

  constructor(factory: LimiterFactory, spec: BlockingLimitSpec) {
    this.limiter = factory(spec);
    this.spec = spec;
  }

  /** Seconds to wait if the key is blocked, otherwise null. */
  async check(key: string): Promise<number | null> {
    const state = await this.limiter.get(key);
    if (state && state.consumedPoints >= this.spec.points && state.msBeforeNext > 0) {
      return state.msBeforeNext / 1000;
    }
    return null;
  }

  /** Counts one attempt; throws 429 when over the limit. */
  async take(key: string): Promise<void> {
    const wait = await this.tryTake(key);
    if (wait !== null) throw tooManyAttempts(wait);
  }

  /** Counts one attempt; returns the seconds to wait when over the limit, otherwise null. */
  async tryTake(key: string): Promise<number | null> {
    try {
      await this.limiter.consume(key);
      return null;
    } catch (rejection) {
      if (rejection instanceof RateLimiterRes) return rejection.msBeforeNext / 1000;
      throw rejection;
    }
  }

  /** Counts a failure; on the last allowed one, blocks the key for `blockSeconds`. */
  async fail(key: string): Promise<void> {
    const remaining = await this.limiter
      .consume(key)
      .then((state) => state.remainingPoints)
      .catch((rejection: unknown) => {
        if (rejection instanceof RateLimiterRes) return 0;
        throw rejection;
      });
    if (remaining <= 0 && this.spec.blockSeconds) {
      await this.limiter.block(key, this.spec.blockSeconds);
    }
  }

  async clear(key: string): Promise<void> {
    await this.limiter.delete(key);
  }
}
