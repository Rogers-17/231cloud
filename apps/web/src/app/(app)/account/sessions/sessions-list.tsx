'use client';

import { sessionSummarySchema } from '@231cloud/contracts/auth';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@231cloud/ui/components/alert-dialog';
import { Badge } from '@231cloud/ui/components/badge';
import { Button } from '@231cloud/ui/components/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from '@231cloud/ui/components/item';
import { Skeleton } from '@231cloud/ui/components/skeleton';
import { toast } from '@231cloud/ui/components/sonner';
import { MonitorSmartphoneIcon } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';
import { useSession } from '@/components/session-provider';
import { useApiResource } from '@/components/use-api-resource';
import { SettingsCard } from '@/components/settings-card';
import { api, isApiError } from '@/lib/api';
import { describeUserAgent, formatDateTime } from '@/lib/format';

function fetchSessions(signal?: AbortSignal) {
  return api(
    'GET',
    '/me/sessions',
    z.array(sessionSummarySchema),
    signal ? { signal } : {},
  );
}

export function SessionsList() {
  const { me, handleAuthError } = useSession();
  const { state, reload: load } = useApiResource(fetchSessions, handleAuthError);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function signOutSession(id: string) {
    setBusy(id);
    try {
      await api('DELETE', `/me/sessions/${id}`, z.null());
      toast.success('Signed out of that session.');
      await load();
    } catch (error) {
      if (!handleAuthError(error)) {
        toast.error(isApiError(error) ? error.message : 'Something went wrong.');
      }
    } finally {
      setBusy(null);
    }
  }

  async function signOutOthers() {
    setBusy('others');
    try {
      await api('DELETE', '/me/sessions', z.null());
      toast.success('Signed out of all other sessions.');
      await load();
    } catch (error) {
      if (!handleAuthError(error)) {
        toast.error(isApiError(error) ? error.message : 'Something went wrong.');
      }
    } finally {
      setBusy(null);
    }
  }

  const others = state.kind === 'ready' ? state.data.filter((s) => !s.current) : [];

  return (
    <SettingsCard
      title="Sessions"
      description="Browsers and devices signed in to your account. Sign out of any you don't recognise."
      hint={
        state.kind === 'ready'
          ? `${state.data.length} active ${state.data.length === 1 ? 'session' : 'sessions'}`
          : null
      }
      action={
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogTrigger
            render={
              <Button
                size="sm"
                variant="outline"
                disabled={others.length === 0 || busy !== null}
              />
            }
          >
            Sign out of other sessions
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Sign out of all other sessions?</AlertDialogTitle>
              <AlertDialogDescription>
                Every browser and device except this one will need to sign in again.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setConfirmOpen(false);
                  void signOutOthers();
                }}
              >
                Sign out others
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      }
    >
      {state.kind === 'loading' ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading sessions">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : state.kind === 'error' ? (
        <div role="alert" className="flex items-center justify-between gap-4 text-sm">
          <span>{state.message}</span>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : (
        <ItemGroup className="gap-0 rounded-lg border">
          {state.data.map((session, index) => (
            <div role="listitem" key={session.id}>
              {index > 0 ? <ItemSeparator className="my-0" /> : null}
              <Item size="sm" className="rounded-none" data-testid="session-row">
                <ItemMedia variant="icon">
                  <MonitorSmartphoneIcon />
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle>
                    {describeUserAgent(session.userAgent)}
                    {session.current ? (
                      <Badge variant="secondary">This device</Badge>
                    ) : null}
                  </ItemTitle>
                  <ItemDescription className="truncate">
                    {session.ip ? `${session.ip} · ` : ''}last active{' '}
                    {formatDateTime(session.lastSeenAt, me.user.timeZone)}
                  </ItemDescription>
                </ItemContent>
                {session.current ? null : (
                  <ItemActions>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy !== null}
                      onClick={() => void signOutSession(session.id)}
                      aria-label={`Sign out of ${describeUserAgent(session.userAgent)}, last active ${formatDateTime(session.lastSeenAt, me.user.timeZone)}`}
                    >
                      Sign out
                    </Button>
                  </ItemActions>
                )}
              </Item>
            </div>
          ))}
        </ItemGroup>
      )}
    </SettingsCard>
  );
}
