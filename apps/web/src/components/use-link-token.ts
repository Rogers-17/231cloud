'use client';

import { useSyncExternalStore } from 'react';
import { linkTokenSnapshot } from '@/lib/link-token';

const noSubscription = () => () => {};

/**
 * The email link's token: `undefined` while rendering on the server and hydrating, then the
 * token, or `null` if the link is incomplete.
 */
export function useLinkToken(): string | null | undefined {
  return useSyncExternalStore(noSubscription, linkTokenSnapshot, () => undefined);
}
