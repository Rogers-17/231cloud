import { errorEnvelopeSchema, type ErrorCode } from '@231cloud/contracts/envelope';
import { z } from 'zod';

export type ApiErrorCode = ErrorCode | 'NETWORK' | 'BAD_RESPONSE';

/** A problem with one form field, from the API's validation details (`body.name` → `name`). */
export interface FieldProblem {
  field: string;
  message: string;
}

const NETWORK_MESSAGE = "Can't reach 231Cloud. Check your connection and try again.";
const BAD_RESPONSE_MESSAGE = 'Something went wrong on our side. Try again in a moment.';

/** Any failed API call. `message` is written for people and safe to show. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly fieldProblems: FieldProblem[];
  readonly requestId: string | null;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    fieldProblems: FieldProblem[] = [],
    requestId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldProblems = fieldProblems;
    this.requestId = requestId;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Turns `{ path: 'body.name', message }` details into field problems; other paths are skipped. */
export function fieldProblemsFrom(details: unknown): FieldProblem[] {
  if (!Array.isArray(details)) return [];
  const problems: FieldProblem[] = [];
  for (const detail of details as unknown[]) {
    if (typeof detail !== 'object' || detail === null) continue;
    const { path, message } = detail as { path?: unknown; message?: unknown };
    if (typeof path !== 'string' || typeof message !== 'string') continue;
    if (!path.startsWith('body.')) continue;
    problems.push({ field: path.slice('body.'.length), message });
  }
  return problems;
}

// The session's CSRF token, in memory only (never in storage). Set from `GET /me`.
let csrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
const UNSAFE_METHODS = new Set<Method>(['POST', 'PATCH', 'PUT', 'DELETE']);

export interface RequestOptions {
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Calls `/api/v1` on this origin and returns `data`, checked against the contract schema.
 * Writes carry `X-CSRF-Token`. Failures throw `ApiError`; a 401 is left to the caller
 * (a wrong password on the sign-in page is also a 401).
 */
export async function api<S extends z.ZodType>(
  method: Method,
  path: string,
  schema: S,
  options: RequestOptions = {},
): Promise<z.output<S>> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (UNSAFE_METHODS.has(method) && csrfToken) headers['x-csrf-token'] = csrfToken;

  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers,
      body: options.body === undefined ? null : JSON.stringify(options.body),
      credentials: 'same-origin',
      cache: 'no-store',
      ...(options.signal ? { signal: options.signal } : {}),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(0, 'NETWORK', NETWORK_MESSAGE);
  }

  const requestId = response.headers.get('x-request-id');
  if (response.status === 204) {
    const parsed = schema.safeParse(null);
    if (parsed.success) return parsed.data;
    throw new ApiError(204, 'BAD_RESPONSE', BAD_RESPONSE_MESSAGE, [], requestId);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    json = undefined;
  }

  if (!response.ok) {
    const parsed = errorEnvelopeSchema.safeParse(json);
    if (!parsed.success) {
      throw new ApiError(
        response.status,
        response.status === 502 || response.status === 503 || response.status === 504
          ? 'NETWORK'
          : 'BAD_RESPONSE',
        response.status >= 502 ? NETWORK_MESSAGE : BAD_RESPONSE_MESSAGE,
        [],
        requestId,
      );
    }
    const { code, message, details, requestId: id } = parsed.data.error;
    throw new ApiError(response.status, code, message, fieldProblemsFrom(details), id);
  }

  const parsed = z.object({ data: schema }).safeParse(json);
  if (!parsed.success) {
    throw new ApiError(
      response.status,
      'BAD_RESPONSE',
      BAD_RESPONSE_MESSAGE,
      [],
      requestId,
    );
  }
  return (parsed.data as { data: z.output<S> }).data;
}
