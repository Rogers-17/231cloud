import { z } from 'zod';

/** Error codes the API can return. Grows with each module. */
export const errorCodeSchema = z.enum([
  'BAD_REQUEST',
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'CSRF_FAILED',
  'NOT_FOUND',
  'CONFLICT',
  'SLUG_UNAVAILABLE',
  'PROJECT_LIMIT_REACHED',
  'TOKEN_INVALID',
  'PAYLOAD_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE',
  'RATE_LIMITED',
  'INTERNAL',
  'UNAVAILABLE',
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

/** One problem in a request: where (`body.email`) and what. Never contains the submitted value. */
export const validationDetailSchema = z
  .object({ path: z.string(), message: z.string() })
  .meta({ id: 'ValidationDetail' });
export type ValidationDetail = z.infer<typeof validationDetailSchema>;

export const errorEnvelopeSchema = z
  .object({
    error: z.object({
      code: errorCodeSchema,
      message: z.string(),
      details: z.unknown().optional(),
      requestId: z.string(),
    }),
  })
  .meta({ id: 'ErrorEnvelope' });
export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>;

/** Success envelope: `{ data, meta? }`. */
export function dataEnvelopeSchema<T extends z.ZodType>(data: T) {
  return z.object({ data, meta: z.record(z.string(), z.unknown()).optional() });
}
