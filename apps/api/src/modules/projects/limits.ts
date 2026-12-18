import type { LimitSpec } from '../../rate-limit/limiter.ts';

/**
 * Project creation: 30 an hour per user, on top of the per-organization limit. Address
 * checks: 120 a minute per user (typing in the form), which stops scraping the slug list.
 */
export const PROJECT_LIMITS = {
  createUser: { name: 'project-create-user', points: 30, durationSeconds: 60 * 60 },
  slugCheckUser: { name: 'project-slug-check-user', points: 120, durationSeconds: 60 },
} satisfies Record<string, LimitSpec>;
