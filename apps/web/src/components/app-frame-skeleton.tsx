import { Skeleton } from '@231cloud/ui/components/skeleton';

/** Shown while the session loads: the frame's shape, so nothing jumps when it arrives. */
export function AppFrameSkeleton() {
  return (
    <div className="min-h-dvh bg-page" aria-busy="true" aria-label="Loading your account">
      <div className="border-b bg-background">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
          <Skeleton className="size-8 rounded-md" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="ml-auto size-8 rounded-full" />
        </div>
        <div className="flex h-12 items-center gap-6 px-4 sm:px-6">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-16" />
        </div>
      </div>
      <div className="mx-auto max-w-[1200px] space-y-4 px-4 py-8 sm:px-6">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}
