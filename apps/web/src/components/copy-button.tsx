'use client';

import { Button } from '@231cloud/ui/components/button';
import { toast } from '@231cloud/ui/components/sonner';
import { CopyIcon } from 'lucide-react';

export function CopyButton({ value, label }: { value: string; label: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success('Copied.');
    } catch {
      toast.error("Couldn't copy. Select the text and copy it yourself.");
    }
  }
  return (
    <Button
      variant="outline"
      size="icon-sm"
      aria-label={label}
      onClick={() => void copy()}
    >
      <CopyIcon />
    </Button>
  );
}
