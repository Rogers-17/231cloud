import { MailIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AuthHeading } from './auth-heading';

/** "We sent you a link" screen after sign-up and password-reset requests. */
export function CheckEmail({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="text-center">
      <div className="mx-auto mb-6 flex size-12 items-center justify-center rounded-full border bg-background">
        <MailIcon aria-hidden className="size-5 text-muted-foreground" />
      </div>
      <AuthHeading title="Check your email">{children}</AuthHeading>
      <p className="text-sm text-muted-foreground">
        Nothing arrived after a few minutes? Check your spam folder, or{' '}
        <Link href="/sign-in" className="text-link underline underline-offset-4">
          go back to sign in
        </Link>
        .
      </p>
    </div>
  );
}
