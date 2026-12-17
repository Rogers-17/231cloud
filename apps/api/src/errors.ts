import type { ErrorCode } from '@231cloud/contracts/envelope';

/** An error that is safe to show to the caller. Anything else becomes a 500 INTERNAL. */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details: unknown;

  constructor(status: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
