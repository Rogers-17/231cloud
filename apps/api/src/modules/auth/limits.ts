import type { BlockingLimitSpec } from '../../rate-limit/limiter.ts';

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/**
 * Strict limits for account routes (docs/SECURITY.md §2.3). Keyed by email or account
 * where possible: many customers share one IP behind carrier-grade NAT.
 */
export const AUTH_LIMITS = {
  signInFailEmailIp: {
    name: 'auth-signin-email-ip',
    points: 5,
    durationSeconds: 15 * MINUTE,
    blockSeconds: 15 * MINUTE,
  },
  signInFailEmail: {
    name: 'auth-signin-email',
    points: 20,
    durationSeconds: 24 * HOUR,
    blockSeconds: HOUR,
  },
  signInFailIp: {
    name: 'auth-signin-ip',
    points: 300,
    durationSeconds: HOUR,
    blockSeconds: 15 * MINUTE,
  },
  registerEmail: { name: 'auth-register-email', points: 5, durationSeconds: HOUR },
  registerIp: { name: 'auth-register-ip', points: 50, durationSeconds: HOUR },
  resetEmail: { name: 'auth-reset-email', points: 3, durationSeconds: HOUR },
  resetIp: { name: 'auth-reset-ip', points: 30, durationSeconds: HOUR },
  resendUser: { name: 'auth-resend-user', points: 5, durationSeconds: HOUR },
  badTokenIp: { name: 'auth-bad-token-ip', points: 30, durationSeconds: 15 * MINUTE },
} satisfies Record<string, BlockingLimitSpec>;

export type AuthLimitName = keyof typeof AUTH_LIMITS;
