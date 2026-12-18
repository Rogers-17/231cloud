/** PostgreSQL's SQLSTATE for a unique constraint violation. */
export const UNIQUE_VIOLATION = '23505';

/**
 * The SQLSTATE code of a database error, looking through Drizzle's wrapper (`cause`).
 * Undefined for anything that isn't a PostgreSQL error.
 */
export function pgErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current && typeof current === 'object'; depth += 1) {
    const { code, cause } = current as { code?: unknown; cause?: unknown };
    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = cause;
  }
  return undefined;
}

/** Was this a unique violation on the named constraint (or index)? */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  if (pgErrorCode(error) !== UNIQUE_VIOLATION) return false;
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current && typeof current === 'object'; depth += 1) {
    if ((current as { constraint?: unknown }).constraint === constraint) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}
