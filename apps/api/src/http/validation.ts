import type { ValidationDetail } from '@231cloud/contracts/envelope';
import type { z } from 'zod';

export type RequestPart = 'params' | 'query' | 'body' | 'response';

/**
 * Turns Zod issues into `{ path, message }` details. Zod's default messages describe the
 * expected shape, never the submitted value, so passwords and personal data stay out.
 */
export function issuesToDetails(
  part: RequestPart,
  error: z.ZodError,
): ValidationDetail[] {
  return error.issues.map((issue) => ({
    path: [part, ...issue.path.map(String)].join('.'),
    message: issue.message,
  }));
}
