import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';

// Self-hosted Bricolage Grotesque (OFL-1.1): no request to Google at runtime.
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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-LR" className={display.variable}>
      <body className="min-h-dvh bg-bg text-text antialiased">{children}</body>
    </html>
  );
}
