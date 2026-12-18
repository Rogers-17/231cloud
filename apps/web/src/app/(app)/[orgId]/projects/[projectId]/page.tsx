import type { Metadata } from 'next';
import { PageContainer } from '@/components/app-frame';
import { ProjectOverview } from './project-overview';

export const metadata: Metadata = { title: 'Project | 231Cloud' };

export default function ProjectPage() {
  return (
    <PageContainer>
      <ProjectOverview />
    </PageContainer>
  );
}
