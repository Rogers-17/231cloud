'use client';

import {
  createOrganizationBody,
  organizationSummarySchema,
  type CreateOrganizationBody,
} from '@231cloud/contracts/organizations';
import { Button } from '@231cloud/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@231cloud/ui/components/dialog';
import { FieldGroup } from '@231cloud/ui/components/field';
import { Spinner } from '@231cloud/ui/components/spinner';
import { toast } from '@231cloud/ui/components/sonner';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { FormAlert } from './form-alert';
import { applyApiError, TextField, type FormProblem } from './form-fields';
import { useSession } from './session-provider';

/** "Create team" from the organization switcher or the command menu. */
export function CreateTeamDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { refresh, handleAuthError } = useSession();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const form = useForm<CreateOrganizationBody>({
    resolver: zodResolver(createOrganizationBody),
    defaultValues: { name: '' },
  });

  function close(next: boolean) {
    if (!next) {
      form.reset();
      setProblem(null);
    }
    onOpenChange(next);
  }

  async function onSubmit(values: CreateOrganizationBody) {
    setProblem(null);
    try {
      const team = await api('POST', '/organizations', organizationSummarySchema, {
        body: values,
      });
      await refresh();
      close(false);
      toast.success(`${team.name} is ready.`);
      router.push(`/${team.id}`);
    } catch (error) {
      if (handleAuthError(error)) return;
      setProblem(applyApiError(error, form.setError, ['name']));
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
          className="space-y-6"
        >
          <DialogHeader>
            <DialogTitle>Create a team</DialogTitle>
            <DialogDescription>
              Work on sites together. You&apos;ll be the owner of the team.
            </DialogDescription>
          </DialogHeader>
          <FormAlert problem={problem} />
          <FieldGroup>
            <TextField
              control={form.control}
              name="name"
              label="Team name"
              placeholder="e.g. Kollie's Cookshop"
              autoComplete="organization"
              maxLength={100}
              autoFocus
            />
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? <Spinner /> : null}
              Create team
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
