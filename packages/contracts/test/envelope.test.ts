import { describe, expect, it } from 'vitest';
import { errorEnvelopeSchema } from '../src/envelope.ts';
import { healthResponseSchema } from '../src/health.ts';

describe('contracts', () => {
  it('accepts a valid health response', () => {
    const body = {
      data: { status: 'ok', version: '0.1.0', checks: { database: 'ok', jobs: 'ok' } },
    };
    expect(healthResponseSchema.parse(body)).toEqual(body);
  });

  it('rejects an unknown error code', () => {
    const result = errorEnvelopeSchema.safeParse({
      error: { code: 'TEAPOT', message: 'x', requestId: 'r' },
    });
    expect(result.success).toBe(false);
  });
});
