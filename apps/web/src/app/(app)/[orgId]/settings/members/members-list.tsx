'use client';

import { memberSchema } from '@231cloud/contracts/organizations';
import { Avatar, AvatarFallback } from '@231cloud/ui/components/avatar';
import { Badge } from '@231cloud/ui/components/badge';
import { Button } from '@231cloud/ui/components/button';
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
import { useCallback } from 'react';
import { z } from 'zod';
import { roleLabel } from '@/components/org-switcher';
import { useCurrentOrganization, useSession } from '@/components/session-provider';
import { SettingsCard } from '@/components/settings-card';
import { useApiResource } from '@/components/use-api-resource';
import { api } from '@/lib/api';
import { formatDate, initials } from '@/lib/format';

/** Members, read-only until invitations and role changes arrive (increment 1.11). */
export function MembersList() {
  const organization = useCurrentOrganization();
  const { me, handleAuthError } = useSession();
  const id = organization?.id ?? '';
  const fetchMembers = useCallback(
    (signal?: AbortSignal) =>
      api(
        'GET',
        `/organizations/${id}/members`,
        z.array(memberSchema),
        signal ? { signal } : {},
      ),
    [id],
  );
  const { state, reload } = useApiResource(fetchMembers, handleAuthError);

  return (
    <SettingsCard
      title="Members"
      description={
        organization?.kind === 'personal'
          ? 'A personal organization has one member: you. Create a team to work with others.'
          : 'People who can open this organization, and what they can do.'
      }
    >
      {state.kind === 'loading' ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading members">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : state.kind === 'error' ? (
        <div role="alert" className="flex items-center justify-between gap-4 text-sm">
          <span>{state.message}</span>
          <Button size="sm" variant="outline" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      ) : (
        <ItemGroup className="gap-0 rounded-lg border">
          {state.data.map((member, index) => (
            <div role="listitem" key={member.user.id}>
              {index > 0 ? <ItemSeparator className="my-0" /> : null}
              <Item size="sm" className="rounded-none">
                <ItemMedia>
                  <Avatar className="size-8">
                    <AvatarFallback className="text-xs">
                      {initials(member.user.name)}
                    </AvatarFallback>
                  </Avatar>
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle className="truncate">
                    {member.user.name}
                    {member.user.id === me.user.id ? (
                      <Badge variant="secondary">You</Badge>
                    ) : null}
                  </ItemTitle>
                  <ItemDescription className="truncate">
                    {member.user.email} · joined{' '}
                    {formatDate(member.createdAt, me.user.timeZone)}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant="outline">{roleLabel(member.role)}</Badge>
                </ItemActions>
              </Item>
            </div>
          ))}
        </ItemGroup>
      )}
    </SettingsCard>
  );
}
