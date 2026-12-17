import { z } from 'zod';
import { dataEnvelopeSchema } from './envelope.ts';

export const checkStatusSchema = z.enum(['ok', 'error']);

export const healthSchema = z
  .object({
    status: z.enum(['ok', 'degraded']),
    version: z.string(),
    checks: z.object({ database: checkStatusSchema, jobs: checkStatusSchema }),
  })
  .meta({ id: 'Health' });
export type Health = z.infer<typeof healthSchema>;

export const healthResponseSchema = dataEnvelopeSchema(healthSchema);
export type HealthResponse = z.infer<typeof healthResponseSchema>;
