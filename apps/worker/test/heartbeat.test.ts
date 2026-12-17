import { createBoss } from '@231cloud/jobs/boss';
import { QUEUES } from '@231cloud/jobs/queues';
import type { Job } from 'pg-boss';
import { pino } from 'pino';
import { afterAll, describe, expect, inject, it, vi } from 'vitest';
import {
  heartbeatHandler,
  HEARTBEAT_CRON,
  registerHeartbeat,
} from '../src/jobs/heartbeat.ts';

const boss = createBoss(inject('databaseUrl'), {
  supervise: false,
  registerInstance: false,
});

afterAll(async () => {
  await boss.stop({ graceful: false });
});

describe('heartbeat job', () => {
  it('logs one line per job', async () => {
    const info = vi.fn();
    await heartbeatHandler({ info })([
      { id: 'job-1', name: QUEUES.heartbeat } as Job,
      { id: 'job-2', name: QUEUES.heartbeat } as Job,
    ]);
    expect(info).toHaveBeenCalledTimes(2);
    expect(info).toHaveBeenCalledWith(
      { jobId: 'job-1', queue: QUEUES.heartbeat },
      'heartbeat',
    );
  });

  it('schedules every minute on Monrovia time', async () => {
    await boss.start();
    await registerHeartbeat(boss, pino({ level: 'silent' }));
    const schedules = await boss.getSchedules(QUEUES.heartbeat);
    expect(schedules).toHaveLength(1);
    expect(schedules[0]?.cron).toBe(HEARTBEAT_CRON);
    expect(schedules[0]?.timezone).toBe('Africa/Monrovia');
  });
});
