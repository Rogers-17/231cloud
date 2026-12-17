import type { LimitSpec } from '../../rate-limit/limiter.ts';

/** Organization creation: 10 per hour per user, on top of the team limit (D-19). */
export const ORGANIZATION_LIMITS = {
  createUser: { name: 'org-create-user', points: 10, durationSeconds: 60 * 60 },
} satisfies Record<string, LimitSpec>;
