'use client';

import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { PageContainer } from '@/components/app-frame';
import { SettingsNav } from '@/components/tab-nav';

export default function OrganizationSettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { orgId } = useParams<{ orgId: string }>();
  return (
    <PageContainer>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Settings</h1>
      <div className="flex flex-col gap-6 md:flex-row md:gap-10">
        <SettingsNav
          label="Organization settings"
          links={[
            { href: `/${orgId}/settings`, label: 'General', exact: true },
            { href: `/${orgId}/settings/members`, label: 'Members' },
          ]}
        />
        <div className="min-w-0 flex-1 space-y-6">{children}</div>
      </div>
    </PageContainer>
  );
}
