'use client';

import { meSchema, type Me } from '@231cloud/contracts/auth';
import {
  organizationSummarySchema,
  type OrganizationSummary,
} from '@231cloud/contracts/organizations';
import { Button } from '@231cloud/ui/components/button';
import { useParams, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { z } from 'zod';
import { api, isApiError, setCsrfToken } from '@/lib/api';
import { signInUrl } from '@/lib/safe-next';
import { AppFrameSkeleton } from './app-frame-skeleton';
import { useApiResource } from './use-api-resource';

const organizationListSchema = z.array(organizationSummarySchema);

interface SessionValue {
  me: Me;
  organizations: OrganizationSummary[];
  /** Loads `/me` and the organization list again (after a rename, a new team, …). */
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Sends the person to sign-in when the API says the session is gone. True if it did. */
  handleAuthError: (error: unknown) => boolean;
}

const SessionContext = createContext<SessionValue | null>(null);

async function loadSession(signal?: AbortSignal) {
  const options = signal ? { signal } : {};
  const [me, organizations] = await Promise.all([
    api('GET', '/me', meSchema, options),
    api('GET', '/organizations', organizationListSchema, options),
  ]);
  setCsrfToken(me.csrfToken);
  return { me, organizations };
}

async function signOut() {
  try {
    await api('POST', '/auth/logout', z.null());
  } catch {
    // Signed out already, or offline: the API clears the cookie whenever it answers.
  }
  setCsrfToken(null);
  // A full page load drops everything held in memory; `replace` keeps the account pages
  // out of the back button's history.
  window.location.replace('/sign-in');
}

/**
 * The signed-in area's data: the user, the CSRF token (kept in memory by `lib/api.ts`) and
 * the organizations. The API stays the judge: any 401 sends the person to sign-in.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();

  const handleAuthError = useCallback(
    (error: unknown) => {
      if (!isApiError(error) || error.status !== 401) return false;
      setCsrfToken(null);
      router.replace(signInUrl(`${window.location.pathname}${window.location.search}`));
      return true;
    },
    [router],
  );

  const { state, reload } = useApiResource(loadSession, handleAuthError);

  const value = useMemo<SessionValue | null>(
    () =>
      state.kind === 'ready'
        ? { ...state.data, refresh: reload, signOut, handleAuthError }
        : null,
    [state, reload, handleAuthError],
  );

  if (state.kind === 'loading') return <AppFrameSkeleton />;
  if (state.kind === 'error' || !value) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-page p-6">
        <div role="alert" className="max-w-sm space-y-4 text-center">
          <h1 className="text-lg font-semibold">We couldn&apos;t load your account</h1>
          <p className="text-sm text-muted-foreground">
            {state.kind === 'error' ? state.message : 'Something went wrong.'}
          </p>
          {state.kind === 'error' && state.requestId ? (
            <p className="font-mono text-xs text-muted-foreground">
              Reference: {state.requestId}
            </p>
          ) : null}
          <Button onClick={() => void reload()}>Try again</Button>
        </div>
      </div>
    );
  }
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession() is only available inside <SessionProvider>');
  return value;
}

/** The organization in the URL (`/[orgId]/…`), if the person is a member of it. */
export function useCurrentOrganization(): OrganizationSummary | null {
  const { organizations } = useSession();
  const params = useParams<{ orgId?: string }>();
  return organizations.find((org) => org.id === params.orgId) ?? null;
}
