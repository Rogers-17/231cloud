import { Toaster } from '@231cloud/ui/components/sonner';
import { TooltipProvider } from '@231cloud/ui/components/tooltip';
import type { ReactNode } from 'react';

/** Tooltips and toasts for the preview page (the dashboard layout will do the same). */
export default function DesignLayout({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      {children}
      <Toaster />
    </TooltipProvider>
  );
}
