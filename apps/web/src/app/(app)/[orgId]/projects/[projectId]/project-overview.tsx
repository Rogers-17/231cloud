'use client';

import { StatusDot } from '@231cloud/ui/components/status-dot';
import { SettingsCard } from '@/components/settings-card';
import { formatDate } from '@/lib/format';
import { displayAddress, projectStatus } from '@/lib/projects';
import { useProject } from './project-context';

/**
 * What the project is and where it will live. Nothing is served yet: files, the editor and
 * publishing arrive in Phase 2, so the address is shown as text, never as a link.
 */
export function ProjectOverview() {
  const { project } = useProject();
  const status = projectStatus(project.status);
  return (
    <div className="space-y-6">
      <SettingsCard
        title="Not published yet"
        description="When you publish this project, your site will be at this address."
      >
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-muted-foreground">Address</dt>
            <dd className="mt-1 truncate font-mono">{displayAddress(project.url)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status</dt>
            <dd className="mt-1">
              <StatusDot status={status.kind} label={status.label} />
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Created</dt>
            <dd className="mt-1">{formatDate(project.createdAt)}</dd>
          </div>
        </dl>
      </SettingsCard>
    </div>
  );
}
