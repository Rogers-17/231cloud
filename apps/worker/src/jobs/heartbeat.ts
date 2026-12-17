import { QUEUES, SCHEDULE_TZ } from '@231cloud/jobs/queues';
import type { Job, PgBoss } from 'pg-boss';
import type { Logger } from 'pino';

/** Every minute: proves the scheduler and a worker are alive (logs one line). */
export const HEARTBEAT_CRON = '* * * * *';

export function heartbeatHandler(logger: Pick<Logger, 'info'>) {
  return async (jobs: Job[]): Promise<void> => {
    for (const job of jobs) logger.info({ jobId: job.id, queue: job.name }, 'heartbeat');
  };
}

export async function registerHeartbeat(boss: PgBoss, logger: Logger): Promise<void> {
  await boss.createQueue(QUEUES.heartbeat);
  await boss.schedule(QUEUES.heartbeat, HEARTBEAT_CRON, null, { tz: SCHEDULE_TZ });
  await boss.work(QUEUES.heartbeat, heartbeatHandler(logger));
}
