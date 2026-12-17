/** Queue names: `<area>.<action>` (docs/CONVENTIONS.md §5). Every queue is created by `db:migrate`. */
export const QUEUES = {
  heartbeat: 'maintenance.heartbeat',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

/** Scheduled jobs run on Monrovia time. */
export const SCHEDULE_TZ = 'Africa/Monrovia';
