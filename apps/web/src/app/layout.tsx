import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { ThemeProvider } from '@/components/theme-provider';
import './globals.css';

// Self-hosted Bricolage Grotesque (OFL-1.1): no request to Google at runtime. Used for the
// wordmark and landing-page headings only; the app uses the system font stack.
const display = localFont({
  src: '../../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
  variable: '--font-display-loaded',
  weight: '200 800',
  display: 'swap',
});

export const metadata: Metadata = {
  title: '231Cloud',
  description:
    'Build a website with AI or paste your code, publish it in seconds, and pay in LRD.',
};

/**
 * Root layout: theme only, so the landing page stays light. Toasts and tooltips are added by
 * the layouts that use them (`(app)/layout.tsx`, `design/layout.tsx`).
 *
 * Reading the request's nonce (set by `src/proxy.ts`) makes every page render per request,
 * which a nonce-based CSP needs. The theme script is the only inline script we add.
 */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang="en-LR" className={display.variable} suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          {...(nonce ? { nonce } : {})}
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
