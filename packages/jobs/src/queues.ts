import type { Queue } from 'pg-boss';

/** Queue names: `<area>.<action>` (docs/CONVENTIONS.md §5). Every queue is created by `db:migrate`. */
export const QUEUES = {
  heartbeat: 'maintenance.heartbeat',
  authEmail: 'email.auth',
  emailDeadLetter: 'email.dead_letter',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

/** Retry and dead-letter settings per queue. Dead-letter queues come first. */
export const QUEUE_OPTIONS: { name: QueueName; options: Omit<Queue, 'name'> }[] = [
  { name: QUEUES.heartbeat, options: {} },
  { name: QUEUES.emailDeadLetter, options: { retentionSeconds: 30 * 24 * 60 * 60 } },
  {
    name: QUEUES.authEmail,
    // 5 attempts in all, backing off from 30 s; then the dead-letter queue for a person to look at.
    options: {
      retryLimit: 4,
      retryDelay: 30,
      retryBackoff: true,
      retryDelayMax: 600,
      expireInSeconds: 120,
      deadLetter: QUEUES.emailDeadLetter,
    },
  },
];

/** Payload of `email.auth`: only ids. The worker creates link tokens itself. */
export interface AuthEmailJob {
  kind: 'verify_email' | 'password_reset' | 'account_exists';
  userId: string;
}

/** Scheduled jobs run on Monrovia time. */
export const SCHEDULE_TZ = 'Africa/Monrovia';
