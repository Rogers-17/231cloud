'use client';

import { healthResponseSchema, type Health } from '@231cloud/contracts/health';
import { Card, CardContent, CardHeader, CardTitle } from '@231cloud/ui/components/card';
import { Skeleton } from '@231cloud/ui/components/skeleton';
import { StatusDot } from '@231cloud/ui/components/status-dot';
import { useEffect, useState } from 'react';

type State =
  | { kind: 'loading' }
  | { kind: 'ok'; health: Health; httpStatus: number }
  | { kind: 'error'; message: string };

export function HealthStatus() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/health', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const parsed = healthResponseSchema.safeParse(await response.json());
        setState(
          parsed.success
            ? { kind: 'ok', health: parsed.data.data, httpStatus: response.status }
            : { kind: 'error', message: 'The API answered with an unexpected shape.' },
        );
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          kind: 'error',
          message: `Can't reach the API. Is \`pnpm dev\` running? (${String(error)})`,
        });
      });
    return () => controller.abort();
  }, []);

  if (state.kind === 'loading') return <Skeleton className="h-40 w-full" />;
  if (state.kind === 'error')
    return (
      <p role="alert" className="text-sm text-destructive">
        {state.message}
      </p>
    );

  const ok = state.health.status === 'ok';
  return (
    <Card aria-live="polite">
      <CardHeader>
        <CardTitle>
          <StatusDot
            status={ok ? 'live' : 'failed'}
            label={`${ok ? 'All systems working' : 'Something is down'} (HTTP ${state.httpStatus})`}
          />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <pre className="overflow-x-auto font-mono text-sm">
          {JSON.stringify(state.health, null, 2)}
        </pre>
      </CardContent>
    </Card>
  );
}
