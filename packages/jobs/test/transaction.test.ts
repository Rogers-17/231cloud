import { createDb, createPool } from '@231cloud/db/client';
import type { PgBoss } from 'pg-boss';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createBoss, installJobs, jobsDb, jobsInstalled } from '../src/boss.ts';
import { QUEUES } from '../src/queues.ts';

const QUEUE = 'test.transactional';
const pool = createPool(inject('databaseUrl'));
const db = createDb(pool);
let boss: PgBoss;

beforeAll(async () => {
  boss = createBoss(inject('databaseUrl'), {
    supervise: false,
    schedule: false,
    registerInstance: false,
  });
  await boss.start();
  await boss.createQueue(QUEUE);
});

afterAll(async () => {
  await boss.stop({ graceful: false });
  await pool.end();
});

class Rollback extends Error {}

describe('transactional enqueue (ARCHITECTURE §7)', () => {
  it('installs again on an existing database without errors (db:migrate twice)', async () => {
    await expect(installJobs(inject('databaseUrl'))).resolves.toBeUndefined();
    const queue = await boss.getQueue(QUEUES.authEmail);
    expect(queue).toMatchObject({ retryLimit: 4, deadLetter: QUEUES.emailDeadLetter });
  });

  it('reports the pg-boss schema as installed', async () => {
    expect(await jobsInstalled(pool)).toBe(true);
  });

  it('keeps no job when the transaction rolls back', async () => {
    let jobId: string | null = null;
    await expect(
      db.transaction(async (tx) => {
        jobId = await boss.send(QUEUE, { step: 'rollback' }, { db: jobsDb(tx) });
        throw new Rollback();
      }),
    ).rejects.toBeInstanceOf(Rollback);
    expect(jobId).not.toBeNull();
    expect(await boss.findJobs(QUEUE, { id: jobId ?? '' })).toHaveLength(0);
  });

  it('keeps the job when the transaction commits', async () => {
    const jobId = await db.transaction(async (tx) =>
      boss.send(QUEUE, { step: 'commit' }, { db: jobsDb(tx) }),
    );
    expect(jobId).not.toBeNull();
    const jobs = await boss.findJobs<{ step: string }>(QUEUE, { id: jobId ?? '' });
    expect(jobs.map((job) => job.data.step)).toEqual(['commit']);
  });
});
