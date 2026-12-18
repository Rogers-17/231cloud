'use client';

import type { OrganizationSummary } from '@231cloud/contracts/organizations';
import { Button } from '@231cloud/ui/components/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@231cloud/ui/components/command';
import { Popover, PopoverContent, PopoverTrigger } from '@231cloud/ui/components/popover';
import { ChevronsUpDownIcon, PlusIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { OrgAvatar } from './org-avatar';
import { useSession } from './session-provider';

const ROLE_LABELS: Record<OrganizationSummary['role'], string> = {
  owner: 'Owner',
  admin: 'Admin',
  editor: 'Editor',
  billing: 'Billing',
};

export function roleLabel(role: OrganizationSummary['role']): string {
  return ROLE_LABELS[role];
}

/**
 * Organization switcher in the top bar: shadcn/ui's combobox pattern (Popover + Command).
 * Written by us as a composition (docs/CONVENTIONS.md §6).
 */
export function OrgSwitcher({
  current,
  onCreateTeam,
}: {
  current: OrganizationSummary;
  onCreateTeam: () => void;
}) {
  const router = useRouter();
  const { organizations } = useSession();
  const [open, setOpen] = useState(false);
  const personal = organizations.filter((org) => org.kind === 'personal');
  const teams = organizations.filter((org) => org.kind === 'team');

  function choose(id: string) {
    setOpen(false);
    router.push(`/${id}`);
  }

  const item = (org: OrganizationSummary) => (
    <CommandItem
      key={org.id}
      value={`${org.name} ${org.id}`}
      data-checked={org.id === current.id ? 'true' : undefined}
      onSelect={() => choose(org.id)}
    >
      <OrgAvatar name={org.name} className="size-5" />
      <span className="truncate">{org.name}</span>
    </CommandItem>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="ghost" className="h-8 max-w-[60vw] gap-2 px-2 sm:max-w-xs" />
        }
      >
        <OrgAvatar name={current.name} />
        <span className="truncate font-medium">{current.name}</span>
        <span className="hidden rounded-full border px-1.5 py-px text-[0.6875rem] font-normal text-muted-foreground sm:inline">
          {current.kind === 'personal' ? 'Personal' : roleLabel(current.role)}
        </span>
        <span className="sr-only">, switch organization</span>
        <ChevronsUpDownIcon className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        <Command>
          <CommandInput placeholder="Find an organization…" />
          <CommandList>
            <CommandEmpty>No organization with that name.</CommandEmpty>
            {personal.length > 0 ? (
              <CommandGroup heading="Personal">{personal.map(item)}</CommandGroup>
            ) : null}
            {teams.length > 0 ? (
              <CommandGroup heading="Teams">{teams.map(item)}</CommandGroup>
            ) : null}
            <CommandGroup className="border-t">
              <CommandItem
                value="create team"
                onSelect={() => {
                  setOpen(false);
                  onCreateTeam();
                }}
              >
                <PlusIcon />
                Create team
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
