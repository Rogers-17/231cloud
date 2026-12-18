import type { Metadata } from 'next';
import { PageContainer } from '@/components/app-frame';
import { VerifyBanner } from '@/components/verify-banner';
import { ProjectsOverview } from './projects-overview';

export const metadata: Metadata = { title: 'Overview | 231Cloud' };

/** Organization overview: its projects. */
export default function OverviewPage() {
  return (
    <PageContainer>
      <VerifyBanner />
      <ProjectsOverview />
    </PageContainer>
  );
}
