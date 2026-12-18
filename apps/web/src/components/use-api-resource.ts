'use client';

import { useCallback, useEffect, useState } from 'react';
import { isApiError } from '@/lib/api';

export type Resource<T> =
  | { kind: 'loading' }
  | { kind: 'ready'; data: T }
  | { kind: 'error'; message: string; requestId: string | null };

const LOADING = { kind: 'loading' } as const;

async function settle<T>(
  fetcher: (signal?: AbortSignal) => Promise<T>,
  onAuthError: (error: unknown) => boolean,
  signal?: AbortSignal,
): Promise<Resource<T> | null> {
  try {
    return { kind: 'ready', data: await fetcher(signal) };
  } catch (error) {
    if (signal?.aborted || onAuthError(error)) return null;
    return {
      kind: 'error',
      message: isApiError(error) ? error.message : 'Something went wrong.',
      requestId: isApiError(error) ? error.requestId : null,
    };
  }
}

/**
 * Loads one API resource for a component: loading, ready or error, plus `reload()`.
 * `fetcher` must be stable (`useCallback`); when it changes (another organization), the
 * state reads as loading until the new data arrives. A 401 goes to `onAuthError`.
 */
export function useApiResource<T>(
  fetcher: (signal?: AbortSignal) => Promise<T>,
  onAuthError: (error: unknown) => boolean,
): { state: Resource<T>; reload: () => Promise<void> } {
  const [entry, setEntry] = useState<{
    fetcher: typeof fetcher;
    state: Resource<T>;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void settle(fetcher, onAuthError, controller.signal).then((state) => {
      if (state && !controller.signal.aborted) setEntry({ fetcher, state });
    });
    return () => controller.abort();
  }, [fetcher, onAuthError]);

  const reload = useCallback(async () => {
    const state = await settle(fetcher, onAuthError);
    if (state) setEntry({ fetcher, state });
  }, [fetcher, onAuthError]);

  return { state: entry?.fetcher === fetcher ? entry.state : LOADING, reload };
}
