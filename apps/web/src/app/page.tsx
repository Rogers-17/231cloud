import { BRAND_NAME, TAGLINE } from '@231cloud/ui/brand';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[1200px] flex-col justify-center gap-6 px-4 py-16 sm:px-6">
      <p className="font-display text-2xl font-extrabold">
        <span className="text-primary">231</span>Cloud
      </p>
      <h1 className="font-display max-w-3xl text-4xl leading-tight font-extrabold sm:text-6xl">
        {TAGLINE}
      </h1>
      <p className="max-w-xl text-lg text-muted">
        Liberian websites, built with AI or pasted code, live on a free address.{' '}
        {BRAND_NAME} is being built now.
      </p>
      <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold">
        <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
        Coming soon
      </p>
    </main>
  );
}
