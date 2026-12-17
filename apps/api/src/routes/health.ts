import type { Health, HealthResponse } from '@231cloud/contracts/health';
import { Router } from 'express';

export type HealthCheck = () => Promise<void>;

export interface HealthDeps {
  version: string;
  checks: { database: HealthCheck; jobs: HealthCheck };
  timeoutMs?: number;
}

async function run(check: HealthCheck, timeoutMs: number): Promise<'ok' | 'error'> {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      check(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('health check timed out')), timeoutMs);
      }),
    ]);
    return 'ok';
  } catch {
    return 'error';
  } finally {
    clearTimeout(timer);
  }
}

/** `GET /health`: 200 when every dependency answers, 503 otherwise. Never cached. */
export function healthRouter({ version, checks, timeoutMs = 2000 }: HealthDeps): Router {
  const router = Router();
  router.get('/health', async (_req, res) => {
    const [database, jobs] = await Promise.all([
      run(checks.database, timeoutMs),
      run(checks.jobs, timeoutMs),
    ]);
    const status: Health['status'] =
      database === 'ok' && jobs === 'ok' ? 'ok' : 'degraded';
    const body: HealthResponse = {
      data: { status, version, checks: { database, jobs } },
    };
    res.set('Cache-Control', 'no-store');
    res.status(status === 'ok' ? 200 : 503).json(body);
  });
  return router;
}
