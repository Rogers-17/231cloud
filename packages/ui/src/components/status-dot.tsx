import { cn } from 'cn';
import type { ComponentProps } from 'react';

/** Deployment and site states shown as a coloured dot with a label. */
export const STATUS_KINDS = ['live', 'building', 'failed', 'queued', 'draft'] as const;
export type StatusKind = (typeof STATUS_KINDS)[number];

const DOT: Record<StatusKind, string> = {
  live: 'bg-status-live',
  building: 'bg-status-building animate-pulse',
  failed: 'bg-status-failed',
  queued: 'bg-status-queued',
  draft: 'bg-muted-foreground',
};

/**
 * Dashboard status: a small dot plus its label ("Live", "Building", …). Written by us:
 * shadcn/ui has no status indicator. The label is required, so colour never carries the
 * meaning alone (WCAG 1.4.1).
 */
export function StatusDot({
  status,
  label,
  className,
  ...props
}: ComponentProps<'span'> & { status: StatusKind; label: string }) {
  return (
    <span
      data-slot="status-dot"
      data-status={status}
      className={cn('inline-flex items-center gap-2 text-sm', className)}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn('size-2 shrink-0 rounded-full', DOT[status])}
      />
      <span>{label}</span>
    </span>
  );
}
