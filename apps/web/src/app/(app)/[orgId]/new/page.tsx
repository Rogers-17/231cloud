import type { Metadata } from 'next';
import { PageContainer } from '@/components/app-frame';
import { NewProjectForm } from './new-project-form';

export const metadata: Metadata = { title: 'New project | 231Cloud' };

export default function NewProjectPage() {
  return (
    <PageContainer>
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-semibold tracking-tight">New project</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">
          A project is one website. Choose its name and its address.
        </p>
        <NewProjectForm />
      </div>
    </PageContainer>
  );
}
