import { cn } from '@231cloud/ui/lib/utils';
import { initials } from '@/lib/format';

/** Square initials tile for an organization (no uploaded logos yet, no outside image services). */
export function OrgAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-md border bg-muted text-[0.625rem] font-semibold text-foreground',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
