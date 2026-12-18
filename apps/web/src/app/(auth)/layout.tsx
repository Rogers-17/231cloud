import { Logo } from '@231cloud/ui/components/logo';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Sign-in, sign-up and email-link pages: app look, one narrow column. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <header className="flex h-16 items-center px-4 sm:px-6">
        <Link
          href="/"
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Logo />
        </Link>
      </header>
      <main id="main" className="flex flex-1 justify-center px-4 pt-8 pb-16 sm:pt-16">
        <div className="w-full max-w-sm">{children}</div>
      </main>
      <footer className="flex h-14 items-center justify-center gap-4 text-xs text-muted-foreground">
        <Link className="hover:text-foreground" href="/status">
          Status
        </Link>
      </footer>
    </div>
  );
}
