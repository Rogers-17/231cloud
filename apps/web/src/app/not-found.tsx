import { buttonVariants } from '@231cloud/ui/components/button';
import { Logo } from '@231cloud/ui/components/logo';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found | 231Cloud' };

export default function NotFound() {
  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-page p-6 text-center"
    >
      <Logo />
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="text-sm text-muted-foreground">
          The address may be mistyped, or the page has moved.
        </p>
      </div>
      <Link href="/dashboard" className={buttonVariants({ variant: 'outline' })}>
        Go to your dashboard
      </Link>
    </main>
  );
}
