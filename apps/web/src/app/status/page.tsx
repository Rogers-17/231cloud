import type { Metadata } from 'next';
import { HealthStatus } from './health-status';

export const metadata: Metadata = {
  title: 'Status (development) | 231Cloud',
  robots: { index: false, follow: false },
};

export default function StatusPage() {
  return (
    <main className="mx-auto max-w-[720px] px-4 py-16">
      <h1 className="font-display mb-2 text-3xl font-extrabold">API status</h1>
      <p className="mb-6 text-muted">
        Development aid: fetches <code className="font-mono">/api/v1/health</code> through
        the same origin.
      </p>
      <HealthStatus />
    </main>
  );
}
