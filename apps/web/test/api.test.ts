import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { api, ApiError, fieldProblemsFrom, setCsrfToken } from '@/lib/api';

const fetchMock = vi.fn<typeof fetch>();

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  setCsrfToken(null);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

const thing = z.object({ id: z.string() });

describe('api()', () => {
  it('returns `data` checked against the schema', async () => {
    fetchMock.mockResolvedValue(json(200, { data: { id: 'a' } }));
    await expect(api('GET', '/things/a', thing)).resolves.toEqual({ id: 'a' });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/v1/things/a');
    expect(init?.credentials).toBe('same-origin');
    expect(init?.cache).toBe('no-store');
  });

  it('sends the CSRF token on writes only, and JSON bodies', async () => {
    setCsrfToken('token-1');
    fetchMock.mockImplementation(() => Promise.resolve(json(200, { data: { id: 'a' } })));
    await api('GET', '/things', thing);
    await api('PATCH', '/things/a', thing, { body: { name: 'x' } });
    const getHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    const patch = fetchMock.mock.calls[1]?.[1];
    const patchHeaders = patch?.headers as Record<string, string>;
    expect(getHeaders['x-csrf-token']).toBeUndefined();
    expect(patchHeaders['x-csrf-token']).toBe('token-1');
    expect(patchHeaders['content-type']).toBe('application/json');
    expect(patch?.body).toBe('{"name":"x"}');
  });

  it('handles 204 No Content', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(api('DELETE', '/things/a', z.null())).resolves.toBeNull();
  });

  it('turns the error envelope into an ApiError with field problems', async () => {
    fetchMock.mockResolvedValue(
      json(400, {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Check the highlighted fields.',
          details: [
            { path: 'body.name', message: 'Enter your name.' },
            { path: 'query.page', message: 'Bad page.' },
          ],
          requestId: 'req-1',
        },
      }),
    );
    const error = await api('POST', '/things', thing, { body: {} }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_FAILED',
      message: 'Check the highlighted fields.',
      requestId: 'req-1',
      fieldProblems: [{ field: 'name', message: 'Enter your name.' }],
    });
  });

  it('keeps 401s for the caller to decide', async () => {
    fetchMock.mockResolvedValue(
      json(401, {
        error: { code: 'UNAUTHENTICATED', message: 'Sign in first.', requestId: 'r' },
      }),
    );
    await expect(api('GET', '/me', thing)).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    });
  });

  it('reports network failures in plain words', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(api('GET', '/me', thing)).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK',
      message: "Can't reach 231Cloud. Check your connection and try again.",
    });
  });

  it('treats a gateway error page as a network problem', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html>Bad gateway</html>', { status: 502 }),
    );
    await expect(api('GET', '/me', thing)).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('refuses a success response with the wrong shape', async () => {
    fetchMock.mockResolvedValue(
      json(200, { data: { nope: true } }, { 'x-request-id': 'req-9' }),
    );
    await expect(api('GET', '/things/a', thing)).rejects.toMatchObject({
      code: 'BAD_RESPONSE',
      requestId: 'req-9',
    });
  });

  it('passes an abort through untouched', async () => {
    const controller = new AbortController();
    controller.abort();
    fetchMock.mockRejectedValue(new DOMException('Aborted', 'AbortError'));
    await expect(
      api('GET', '/me', thing, { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('fieldProblemsFrom', () => {
  it('ignores anything that is not a list of { path, message }', () => {
    expect(fieldProblemsFrom(undefined)).toEqual([]);
    expect(fieldProblemsFrom({ path: 'body.a' })).toEqual([]);
    expect(fieldProblemsFrom([null, 'x', { path: 1, message: 'm' }])).toEqual([]);
  });
});
