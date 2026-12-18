'use client';

import { Badge } from '@231cloud/ui/components/badge';
import { Button, buttonVariants } from '@231cloud/ui/components/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@231cloud/ui/components/empty';
import { Skeleton } from '@231cloud/ui/components/skeleton';
import { ChevronLeftIcon } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { PageContainer } from '@/components/app-frame';
import { useSession } from '@/components/session-provider';
import { TabNav } from '@/components/tab-nav';
import { useApiResource } from '@/components/use-api-resource';
import { isApiError } from '@/lib/api';
import { fetchProject, projectStatus } from '@/lib/projects';
import { ProjectContext } from './project-context';

/** One project: its header and tabs, and the project for the pages below. */
export default function ProjectLayout({ children }: { children: ReactNode }) {
  const { orgId, projectId } = useParams<{ orgId: string; projectId: string }>();
  const { handleAuthError } = useSession();
  // A 404 replaces the whole page, header included. Keyed by id, so it doesn't stick
  // when moving to another project.
  const [missingId, setMissingId] = useState<string | null>(null);
  const fetcher = useCallback(
    (signal?: AbortSignal) =>
      fetchProject(projectId, signal).catch((error: unknown) => {
        if (isApiError(error) && error.status === 404) setMissingId(projectId);
        throw error;
      }),
    [projectId],
  );
  const { state, reload } = useApiResource(fetcher, handleAuthError);
  const value = useMemo(
    () => (state.kind === 'ready' ? { project: state.data, reload } : null),
    [state, reload],
  );

  const header = (
    <div className="border-b bg-background">
      <div className="mx-auto w-full max-w-[1200px] px-4 pt-6 sm:px-6">
        <Link
          href={`/${orgId}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" aria-hidden /> Projects
        </Link>
        {value ? (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="max-w-full min-w-0 truncate text-2xl font-semibold tracking-tight">
              {value.project.name}
            </h1>
            <Badge variant="outline">{projectStatus(value.project.status).label}</Badge>
          </div>
        ) : (
          <Skeleton className="mt-2 h-8 w-64" />
        )}
      </div>
      <TabNav
        label="Project"
        links={[
          { href: `/${orgId}/projects/${projectId}`, label: 'Overview', exact: true },
          { href: `/${orgId}/projects/${projectId}/settings`, label: 'Settings' },
        ]}
      />
    </div>
  );

  if (missingId === projectId) return <ProjectNotFound orgId={orgId} />;
  if (state.kind === 'error') {
    return (
      <>
        {header}
        <PageContainer>
          <div
            role="alert"
            className="flex items-center justify-between gap-4 rounded-lg border p-4 text-sm"
          >
            <span>{state.message}</span>
            <Button size="sm" variant="outline" onClick={() => void reload()}>
              Try again
            </Button>
          </div>
        </PageContainer>
      </>
    );
  }
  return (
    <>
      {header}
      {value ? (
        <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
      ) : (
        <PageContainer>
          <div className="space-y-3" aria-busy="true" aria-label="Loading project">
            <Skeleton className="h-32 w-full" />
          </div>
        </PageContainer>
      )}
    </>
  );
}

/** Same answer for a deleted project, someone else's and a mistyped address. */
function ProjectNotFound({ orgId }: { orgId: string }) {
  return (
    <PageContainer>
      <Empty>
        <EmptyHeader>
          <EmptyTitle>
            <h1 className="text-lg font-semibold">Project not found</h1>
          </EmptyTitle>
          <EmptyDescription>
            It may have been deleted, or the address is wrong.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link href={`/${orgId}`} className={buttonVariants({ variant: 'outline' })}>
            Back to projects
          </Link>
        </EmptyContent>
      </Empty>
    </PageContainer>
  );
}
