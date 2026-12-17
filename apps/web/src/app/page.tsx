import { Badge } from '@231cloud/ui/components/badge';
import { Logo } from '@231cloud/ui/components/logo';
import { BRAND_NAME, TAGLINE } from '@231cloud/ui/brand';

/** Placeholder landing page in the brand look until the marketing increment. */
export default function HomePage() {
  return (
    <main className="brand min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-[1200px] flex-col justify-center gap-6 px-4 py-16 sm:px-6">
        <Logo className="text-2xl" />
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
      </div>
    </main>
  );
}
