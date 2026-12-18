'use client';

import { can } from '@231cloud/contracts/organizations';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@231cloud/ui/components/command';
import {
  GlobeIcon,
  KeyRoundIcon,
  LayoutGridIcon,
  LogOutIcon,
  MonitorIcon,
  MoonIcon,
  PlusIcon,
  SettingsIcon,
  SunIcon,
  UserIcon,
  UsersIcon,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { fetchProjects } from '@/lib/projects';
import { OrgAvatar } from './org-avatar';
import { useSession } from './session-provider';
import { useApiResource } from './use-api-resource';

/**
 * The command menu (`Ctrl K` / `⌘K`): shadcn/ui's CommandDialog. Loaded on first use, so
 * its code isn't part of the first page load.
 */
export default function CommandMenu({
  open,
  onOpenChange,
  currentOrgId,
  onCreateTeam,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentOrgId: string;
  onCreateTeam: () => void;
}) {
  const router = useRouter();
  const { organizations, signOut, handleAuthError } = useSession();
  const { setTheme } = useTheme();
  const current = organizations.find((org) => org.id === currentOrgId);
  const mayCreate = current ? can(current.role, 'projects.write') : false;
  const fetcher = useCallback(
    (signal?: AbortSignal) => fetchProjects(currentOrgId, signal),
    [currentOrgId],
  );
  // Loaded when the menu first opens (this file is lazy-loaded); a failure just hides the group.
  const { state: projects } = useApiResource(fetcher, handleAuthError);

  function run(action: () => void) {
    onOpenChange(false);
    action();
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command menu"
      description="Go to a page, switch organization or change a setting."
    >
      <Command>
        <CommandInput placeholder="Type a command or search…" />
        <CommandList>
          <CommandEmpty>Nothing found.</CommandEmpty>
          <CommandGroup heading="Go to">
            <CommandItem onSelect={() => run(() => router.push(`/${currentOrgId}`))}>
              <LayoutGridIcon /> Overview
            </CommandItem>
            {mayCreate ? (
              <CommandItem
                value="new project create"
                onSelect={() => run(() => router.push(`/${currentOrgId}/new`))}
              >
                <PlusIcon /> New project
              </CommandItem>
            ) : null}
            <CommandItem
              onSelect={() => run(() => router.push(`/${currentOrgId}/settings`))}
            >
              <SettingsIcon /> Organization settings
            </CommandItem>
            <CommandItem
              onSelect={() => run(() => router.push(`/${currentOrgId}/settings/members`))}
            >
              <UsersIcon /> Members
            </CommandItem>
            <CommandItem onSelect={() => run(() => router.push('/account'))}>
              <UserIcon /> Account settings
            </CommandItem>
            <CommandItem onSelect={() => run(() => router.push('/account/sessions'))}>
              <KeyRoundIcon /> Sessions
            </CommandItem>
          </CommandGroup>
          {projects.kind === 'ready' && projects.data.length > 0 ? (
            <CommandGroup className="border-t" heading="Projects">
              {projects.data.slice(0, 20).map((project) => (
                <CommandItem
                  key={project.id}
                  value={`project ${project.name} ${project.slug}`}
                  onSelect={() =>
                    run(() => router.push(`/${currentOrgId}/projects/${project.id}`))
                  }
                >
                  <GlobeIcon />
                  <span className="truncate">{project.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
          <CommandGroup className="border-t" heading="Switch organization">
            {organizations.map((org) => (
              <CommandItem
                key={org.id}
                value={`switch ${org.name} ${org.id}`}
                data-checked={org.id === currentOrgId ? 'true' : undefined}
                onSelect={() => run(() => router.push(`/${org.id}`))}
              >
                <OrgAvatar name={org.name} className="size-5" />
                <span className="truncate">{org.name}</span>
              </CommandItem>
            ))}
            <CommandItem value="create team" onSelect={() => run(onCreateTeam)}>
              <PlusIcon /> Create team
            </CommandItem>
          </CommandGroup>
          <CommandGroup className="border-t" heading="Theme">
            <CommandItem
              value="theme light"
              onSelect={() => run(() => setTheme('light'))}
            >
              <SunIcon /> Light theme
            </CommandItem>
            <CommandItem value="theme dark" onSelect={() => run(() => setTheme('dark'))}>
              <MoonIcon /> Dark theme
            </CommandItem>
            <CommandItem
              value="theme system"
              onSelect={() => run(() => setTheme('system'))}
            >
              <MonitorIcon /> System theme
            </CommandItem>
          </CommandGroup>
          <CommandGroup className="border-t" heading="Account">
            <CommandItem value="sign out" onSelect={() => run(() => void signOut())}>
              <LogOutIcon /> Sign out
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
