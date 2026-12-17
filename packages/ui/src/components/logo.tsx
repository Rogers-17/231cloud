import { cn } from 'cn';
import type { ComponentProps } from 'react';

/**
 * The 231Cloud mark (logo concept A, cloud at sunrise: docs/BRAND_GUIDELINES.md §3) and
 * wordmark. Written by us: shadcn/ui has no logo component. Colours come from tokens.
 */
export function LogoMark({ className, ...props }: ComponentProps<'svg'>) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={cn('size-6 shrink-0', className)}
      {...props}
    >
      {/* The thin border keeps the ink tile visible on dark backgrounds. */}
      <rect
        x="0.5"
        y="0.5"
        width="31"
        height="31"
        rx="6.5"
        fill="var(--color-ink-900)"
        stroke="var(--border)"
      />
      <circle cx="23" cy="11.5" r="5" fill="var(--color-sunrise-400)" />
      <g fill="var(--color-sand-50)">
        <circle cx="11" cy="18" r="5" />
        <circle cx="16.5" cy="17" r="6.5" />
        <circle cx="22" cy="19.5" r="4" />
        <rect x="6" y="17.5" width="20" height="6" rx="3" />
      </g>
      <path
        d="M8 27 H24"
        stroke="var(--color-laterite-500)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Mark + "231Cloud" wordmark. The text is real text, so screen readers read the name. */
export function Logo({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-display text-lg font-extrabold tracking-tight',
        className,
      )}
      {...props}
    >
      <LogoMark />
      <span>
        <span className="text-brand">231</span>Cloud
      </span>
    </span>
  );
}
