import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@231cloud/ui/components/empty';
import { GlobeIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { PageContainer } from '@/components/app-frame';
import { VerifyBanner } from '@/components/verify-banner';

export const metadata: Metadata = { title: 'Overview | 231Cloud' };

/** Organization overview. Projects arrive in increment 1.9; until then, the empty state. */
export default function OverviewPage() {
  return (
    <PageContainer>
      <VerifyBanner />
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Projects</h1>
      <Empty className="border border-dashed bg-background">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <GlobeIcon />
          </EmptyMedia>
          <EmptyTitle>No projects yet</EmptyTitle>
          <EmptyDescription>Your sites will appear here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </PageContainer>
  );
}
