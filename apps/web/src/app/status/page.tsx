import type { Metadata } from 'next';
import { HealthStatus } from './health-status';

export const metadata: Metadata = {
  title: 'Status (development) | 231Cloud',
  robots: { index: false, follow: false },
};

export default function StatusPage() {
  return (
    <main className="min-h-dvh bg-page">
      <div className="mx-auto max-w-[720px] px-4 py-16">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight">API status</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          Development aid: fetches <code className="font-mono">/api/v1/health</code>{' '}
          through the same origin.
        </p>
        <HealthStatus />
      </div>
    </main>
  );
}
