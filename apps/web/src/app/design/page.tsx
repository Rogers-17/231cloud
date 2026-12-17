import { Logo } from '@231cloud/ui/components/logo';
import { Separator } from '@231cloud/ui/components/separator';
import { ThemeToggle } from '@231cloud/ui/components/theme-toggle';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ContrastTable } from './contrast-table';
import { Showcase } from './showcase';

export const metadata: Metadata = {
  title: 'Design preview (development) | 231Cloud',
  robots: { index: false, follow: false },
};

/**
 * Every token and component in the app look and the brand look, light and dark
 * (docs/DEVELOPMENT.md). For review before screens are built; never served in production.
 */
export default function DesignPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <div className="min-h-dvh bg-page">
      <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="text-sm text-muted-foreground">Design preview</span>
          </div>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto flex max-w-[1200px] flex-col gap-12 px-4 py-10 sm:px-6">
        <section className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">App look</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Dashboard, admin and sign-in. Neutral surfaces with thin borders; laterite
            marks links, focus and selection. Switch light and dark at the top right.
          </p>
        </section>
        <ContrastTable />
        <Showcase />
        <Separator />
        <div className="brand -mx-4 flex flex-col gap-12 rounded-xl border px-4 py-10 sm:-mx-6 sm:px-6">
          <section className="flex flex-col gap-2">
            <h1 className="font-display text-3xl font-extrabold tracking-tight">
              Brand look
            </h1>
            <p className="max-w-2xl text-muted-foreground">
              Landing page: sand, laterite and ink from the brand guide. The same
              components, read through the brand tokens.
            </p>
          </section>
          <ContrastTable />
          <Showcase />
        </div>
      </main>
    </div>
  );
}
