'use client';

import {
  can,
  organizationSummarySchema,
  updateOrganizationBody,
  type UpdateOrganizationBody,
} from '@231cloud/contracts/organizations';
import { Button } from '@231cloud/ui/components/button';
import { toast } from '@231cloud/ui/components/sonner';
import { Spinner } from '@231cloud/ui/components/spinner';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CopyButton } from '@/components/copy-button';
import { FormAlert } from '@/components/form-alert';
import { applyApiError, TextField, type FormProblem } from '@/components/form-fields';
import { useCurrentOrganization, useSession } from '@/components/session-provider';
import { SettingsCard } from '@/components/settings-card';
import { api } from '@/lib/api';

export function OrganizationGeneral() {
  const organization = useCurrentOrganization();
  if (!organization) return null;
  return (
    <>
      <RenameCard key={organization.id + organization.name} />
      <SettingsCard
        title="Organization ID"
        description="Support may ask for it. It never changes."
      >
        <div className="flex max-w-md items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-md border bg-muted px-3 py-1.5 font-mono text-sm">
            {organization.id}
          </code>
          <CopyButton value={organization.id} label="Copy organization ID" />
        </div>
      </SettingsCard>
    </>
  );
}

function RenameCard() {
  const organization = useCurrentOrganization();
  const { refresh, handleAuthError } = useSession();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const form = useForm<UpdateOrganizationBody>({
    resolver: zodResolver(updateOrganizationBody),
    defaultValues: { name: organization?.name ?? '' },
  });
  if (!organization) return null;
  const allowed = can(organization.role, 'organization.update');
  const id = organization.id;

  async function onSubmit(values: UpdateOrganizationBody) {
    setProblem(null);
    try {
      const updated = await api(
        'PATCH',
        `/organizations/${id}`,
        organizationSummarySchema,
        {
          body: values,
        },
      );
      toast.success(`Renamed to ${updated.name}.`);
      await refresh();
    } catch (error) {
      if (handleAuthError(error)) return;
      setProblem(applyApiError(error, form.setError, ['name']));
    }
  }

  return (
    <form noValidate onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
      <SettingsCard
        title="Organization name"
        description={
          organization.kind === 'personal'
            ? 'The name of your personal organization, shown in the switcher.'
            : "Your team's name, as members see it."
        }
        hint={
          allowed
            ? 'Up to 100 characters.'
            : 'Only owners and admins can rename this organization.'
        }
        action={
          allowed ? (
            <Button
              type="submit"
              size="sm"
              disabled={form.formState.isSubmitting || !form.formState.isDirty}
            >
              {form.formState.isSubmitting ? <Spinner /> : null}
              Save
            </Button>
          ) : null
        }
      >
        <div className="max-w-md space-y-4">
          <FormAlert problem={problem} />
          <TextField
            control={form.control}
            name="name"
            label="Name"
            maxLength={100}
            autoComplete="organization"
            readOnly={!allowed}
            aria-readonly={!allowed}
          />
        </div>
      </SettingsCard>
    </form>
  );
}
