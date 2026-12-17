import { healthSchema, type Health } from '@231cloud/contracts/health';
import type { ApiRouter } from '../http/define-route.ts';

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

/** `GET /health`: 200 when every dependency answers, 503 otherwise. Never cached or limited. */
export function registerHealthRoute(
  api: ApiRouter,
  { version, checks, timeoutMs = 2000 }: HealthDeps,
): void {
  api.route({
    method: 'get',
    path: '/health',
    summary: 'Service health',
    tags: ['system'],
    rateLimited: false,
    response: {
      schema: healthSchema,
      statuses: { 200: 'Every dependency answers', 503: 'A dependency is down' },
    },
    handler: async ({ res }) => {
      const [database, jobs] = await Promise.all([
        run(checks.database, timeoutMs),
        run(checks.jobs, timeoutMs),
      ]);
      const status: Health['status'] =
        database === 'ok' && jobs === 'ok' ? 'ok' : 'degraded';
      res.set('Cache-Control', 'no-store');
      return {
        status: status === 'ok' ? 200 : 503,
        data: { status, version, checks: { database, jobs } },
      };
    },
  });
}
