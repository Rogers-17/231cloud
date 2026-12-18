'use client';

import { Button } from '@231cloud/ui/components/button';
import { PageContainer } from '@/components/app-frame';
import { isApiError } from '@/lib/api';

/** Error boundary for the signed-in pages: a way back instead of a blank screen. */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const reference = isApiError(error) ? error.requestId : (error.digest ?? null);
  return (
    <PageContainer>
      <div role="alert" className="mx-auto max-w-md space-y-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">
          {isApiError(error) ? error.message : 'This page hit a problem. Try again.'}
        </p>
        {reference ? (
          <p className="font-mono text-xs text-muted-foreground">
            Reference: {reference}
          </p>
        ) : null}
        <Button onClick={reset}>Try again</Button>
      </div>
    </PageContainer>
  );
}
