import type { Metadata } from 'next';
import { PageContainer } from '@/components/app-frame';
import { ProjectSettings } from './project-settings';

export const metadata: Metadata = { title: 'Project settings | 231Cloud' };

export default function ProjectSettingsPage() {
  return (
    <PageContainer>
      <div className="max-w-3xl space-y-6">
        <ProjectSettings />
      </div>
    </PageContainer>
  );
}
