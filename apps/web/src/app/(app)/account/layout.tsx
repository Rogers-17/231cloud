import type { ReactNode } from 'react';
import { PageContainer } from '@/components/app-frame';
import { SettingsNav } from '@/components/tab-nav';

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div aria-hidden className="border-b bg-background" />
      <PageContainer>
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Account settings</h1>
        <div className="flex flex-col gap-6 md:flex-row md:gap-10">
          <SettingsNav
            label="Account settings"
            links={[
              { href: '/account', label: 'General', exact: true },
              { href: '/account/sessions', label: 'Sessions' },
            ]}
          />
          <div className="min-w-0 flex-1 space-y-6">{children}</div>
        </div>
      </PageContainer>
    </>
  );
}
