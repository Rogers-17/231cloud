'use client';

import { useParams, useSelectedLayoutSegment } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { OrgNotFound } from '@/components/org-not-found';
import { useCurrentOrganization } from '@/components/session-provider';
import { TabNav } from '@/components/tab-nav';
import { rememberLastOrganization } from '@/lib/org-choice';

/**
 * Pages of one organization. Membership comes from the session's organization list (the API
 * only lists organizations you belong to); the API checks it again on every request.
 */
export default function OrganizationLayout({ children }: { children: ReactNode }) {
  const { orgId } = useParams<{ orgId: string }>();
  const organization = useCurrentOrganization();
  // Inside a project, the project's own tabs replace the organization's (as on Vercel).
  const inProject = useSelectedLayoutSegment() === 'projects';

  useEffect(() => {
    if (organization) rememberLastOrganization(organization.id);
  }, [organization]);

  if (!organization) return <OrgNotFound />;
  if (inProject) return children;

  return (
    <>
      <div className="border-b bg-background">
        <TabNav
          label="Organization"
          links={[
            { href: `/${orgId}`, label: 'Overview', exact: true },
            { href: `/${orgId}/settings`, label: 'Settings' },
          ]}
        />
      </div>
      {children}
    </>
  );
}
