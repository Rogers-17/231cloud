'use client';

import { can } from '@231cloud/contracts/organizations';
import { MAX_PROJECTS_PER_ORGANIZATION } from '@231cloud/contracts/projects';
import { Button, buttonVariants } from '@231cloud/ui/components/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@231cloud/ui/components/empty';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from '@231cloud/ui/components/item';
import { Skeleton } from '@231cloud/ui/components/skeleton';
import { StatusDot } from '@231cloud/ui/components/status-dot';
import { GlobeIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useCallback } from 'react';
import { OrgAvatar } from '@/components/org-avatar';
import { useCurrentOrganization, useSession } from '@/components/session-provider';
import { useApiResource } from '@/components/use-api-resource';
import { formatDate } from '@/lib/format';
import { displayAddress, fetchProjects, projectStatus } from '@/lib/projects';

/** The organization's projects as Vercel-style rows, or an empty state. */
export function ProjectsOverview() {
  const organization = useCurrentOrganization();
  const { handleAuthError } = useSession();
  const id = organization?.id ?? '';
  const fetcher = useCallback((signal?: AbortSignal) => fetchProjects(id, signal), [id]);
  const { state, reload } = useApiResource(fetcher, handleAuthError);
  if (!organization) return null;
  const mayCreate = can(organization.role, 'projects.write');
  const full =
    state.kind === 'ready' && state.data.length >= MAX_PROJECTS_PER_ORGANIZATION;

  const newProject = mayCreate ? (
    full ? (
      <Button size="sm" disabled title="This organization is at its project limit">
        <PlusIcon /> New project
      </Button>
    ) : (
      <Link href={`/${id}/new`} className={buttonVariants({ size: 'sm' })}>
        <PlusIcon /> New project
      </Link>
    )
  ) : null;

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        {state.kind === 'ready' && state.data.length > 0 ? newProject : null}
      </div>
      {state.kind === 'loading' ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading projects">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : state.kind === 'error' ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-lg border p-4 text-sm"
        >
          <span>{state.message}</span>
          <Button size="sm" variant="outline" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      ) : state.data.length === 0 ? (
        <Empty className="border border-dashed bg-background">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <GlobeIcon />
            </EmptyMedia>
            <EmptyTitle>No projects yet</EmptyTitle>
            <EmptyDescription>
              {mayCreate
                ? 'A project is one website with its own address. Create one to get started.'
                : "Your role can't create projects. Ask an owner, admin or editor."}
            </EmptyDescription>
          </EmptyHeader>
          {mayCreate ? (
            <EmptyContent>
              <Link href={`/${id}/new`} className={buttonVariants()}>
                <PlusIcon /> Create a project
              </Link>
            </EmptyContent>
          ) : null}
        </Empty>
      ) : (
        <>
          <ItemGroup className="gap-0 rounded-lg border bg-background">
            {state.data.map((project, index) => {
              const status = projectStatus(project.status);
              return (
                <div role="listitem" key={project.id}>
                  {index > 0 ? <ItemSeparator className="my-0" /> : null}
                  <Item
                    size="sm"
                    className="rounded-none"
                    render={<Link href={`/${id}/projects/${project.id}`} />}
                  >
                    <ItemMedia>
                      <OrgAvatar name={project.name} className="size-8" />
                    </ItemMedia>
                    <ItemContent className="min-w-0">
                      <ItemTitle className="w-full">
                        <span className="min-w-0 truncate">{project.name}</span>
                      </ItemTitle>
                      <ItemDescription className="line-clamp-none truncate">
                        {displayAddress(project.url)}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions className="hidden flex-col items-end gap-1 sm:flex">
                      <StatusDot status={status.kind} label={status.label} />
                      <span className="text-xs text-muted-foreground">
                        Created {formatDate(project.createdAt)}
                      </span>
                    </ItemActions>
                  </Item>
                </div>
              );
            })}
          </ItemGroup>
          {full ? (
            <p className="mt-3 text-sm text-muted-foreground">
              This organization has {MAX_PROJECTS_PER_ORGANIZATION} projects, the most
              allowed for now. Delete one to make room.
            </p>
          ) : null}
        </>
      )}
    </>
  );
}
