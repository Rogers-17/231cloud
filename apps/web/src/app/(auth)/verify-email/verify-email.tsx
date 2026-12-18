'use client';

import { emailVerifiedSchema } from '@231cloud/contracts/auth';
import { buttonVariants } from '@231cloud/ui/components/button';
import { Spinner } from '@231cloud/ui/components/spinner';
import { CircleAlertIcon, CircleCheckIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AuthHeading } from '@/components/auth-heading';
import { useLinkToken } from '@/components/use-link-token';
import { api, isApiError } from '@/lib/api';

type Result = { kind: 'done' } | { kind: 'failed'; message: string };

const INCOMPLETE = 'This link is incomplete. Open the link from the email again.';

export function VerifyEmail() {
  const token = useLinkToken();
  const [result, setResult] = useState<Result | null>(null);
  // A link works once: React's development double-render must not send it twice.
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    api('POST', '/auth/verify-email', emailVerifiedSchema, { body: { token } })
      .then(() => setResult({ kind: 'done' }))
      .catch((error: unknown) =>
        setResult({
          kind: 'failed',
          message: isApiError(error) ? error.message : 'Something went wrong.',
        }),
      );
  }, [token]);

  const shown: Result | null =
    token === null ? { kind: 'failed', message: INCOMPLETE } : result;

  if (!shown) {
    return (
      <div role="status" className="flex flex-col items-center gap-4 pt-8 text-center">
        <Spinner className="size-6" />
        <p className="text-sm text-muted-foreground">Confirming your email…</p>
      </div>
    );
  }

  if (shown.kind === 'done') {
    return (
      <div role="status" className="text-center">
        <CircleCheckIcon aria-hidden className="mx-auto mb-6 size-10 text-success" />
        <AuthHeading title="Email confirmed">
          Thank you. You can now publish your sites.
        </AuthHeading>
        <Link href="/dashboard" className={buttonVariants({ className: 'w-full' })}>
          Continue to your dashboard
        </Link>
      </div>
    );
  }

  return (
    <div role="alert" className="text-center">
      <CircleAlertIcon aria-hidden className="mx-auto mb-6 size-10 text-destructive" />
      <AuthHeading title="We couldn't confirm your email">{shown.message}</AuthHeading>
      <p className="text-sm text-muted-foreground">
        You can ask for a new link from your dashboard.
      </p>
      <Link
        href="/dashboard"
        className={buttonVariants({ variant: 'outline', className: 'mt-6 w-full' })}
      >
        Go to your dashboard
      </Link>
    </div>
  );
}
