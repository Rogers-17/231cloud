import { Badge } from '@231cloud/ui/components/badge';
import { buttonVariants } from '@231cloud/ui/components/button';
import { Logo } from '@231cloud/ui/components/logo';
import { BRAND_NAME, TAGLINE } from '@231cloud/ui/brand';
import Link from 'next/link';

/**
 * Placeholder landing page in the brand look, with the way in. Its real design and where it
 * is served from wait for the marketing increment (DECISIONS D-26). Signed-in visitors are
 * sent to the dashboard by `src/proxy.ts`.
 */
export default function HomePage() {
  return (
    <div className="brand flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between px-4 sm:px-6">
        <Logo className="text-xl" />
        <nav aria-label="Account" className="flex items-center gap-2">
          <Link href="/sign-in" className={buttonVariants({ variant: 'ghost' })}>
            Sign in
          </Link>
          <Link href="/sign-up" className={buttonVariants()}>
            Sign up
          </Link>
        </nav>
      </header>
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center gap-6 px-4 py-16 sm:px-6"
      >
        <h1 className="max-w-3xl font-display text-4xl leading-tight font-extrabold tracking-tight sm:text-6xl">
          {TAGLINE}
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Liberian websites, built with AI or pasted code, live on a free address.{' '}
          {BRAND_NAME} is being built now.
        </p>
        <Badge className="h-7 gap-2 bg-highlight px-3 text-sm text-highlight-foreground">
          Coming soon
        </Badge>
      </main>
    </div>
  );
}
