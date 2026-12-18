import { Toaster } from '@231cloud/ui/components/sonner';
import { TooltipProvider } from '@231cloud/ui/components/tooltip';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppFrame } from '@/components/app-frame';
import { SessionProvider } from '@/components/session-provider';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Everything behind sign-in: the session, the frame, tooltips and toasts. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <SessionProvider>
        <AppFrame>{children}</AppFrame>
      </SessionProvider>
      <Toaster />
    </TooltipProvider>
  );
}
