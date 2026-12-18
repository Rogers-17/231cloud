'use client';

import { can } from '@231cloud/contracts/organizations';
import {
  projectSchema,
  updateProjectBody,
  type UpdateProjectBody,
} from '@231cloud/contracts/projects';
import { SLUG_HOLD_DAYS } from '@231cloud/contracts/slugs';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@231cloud/ui/components/alert-dialog';
import { Button } from '@231cloud/ui/components/button';
import { Field, FieldLabel } from '@231cloud/ui/components/field';
import { Input } from '@231cloud/ui/components/input';
import { toast } from '@231cloud/ui/components/sonner';
import { Spinner } from '@231cloud/ui/components/spinner';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { CopyButton } from '@/components/copy-button';
import { FormAlert } from '@/components/form-alert';
import { applyApiError, TextField, type FormProblem } from '@/components/form-fields';
import { useCurrentOrganization, useSession } from '@/components/session-provider';
import { SettingsCard } from '@/components/settings-card';
import { api, isApiError } from '@/lib/api';
import { displayAddress } from '@/lib/projects';
import { useProject } from '../project-context';

export function ProjectSettings() {
  const { project } = useProject();
  const organization = useCurrentOrganization();
  if (!organization) return null;
  return (
    <>
      <RenameCard key={project.id + project.name} />
      <SettingsCard
        title="Address"
        description="Where the site will be served once published."
        hint="Changing the address comes in a later update."
      >
        <div className="flex max-w-md items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-md border bg-muted px-3 py-1.5 font-mono text-sm">
            {displayAddress(project.url)}
          </code>
          <CopyButton value={project.url} label="Copy address" />
        </div>
      </SettingsCard>
      <SettingsCard
        title="Project ID"
        description="Support may ask for it. It never changes."
      >
        <div className="flex max-w-md items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-md border bg-muted px-3 py-1.5 font-mono text-sm">
            {project.id}
          </code>
          <CopyButton value={project.id} label="Copy project ID" />
        </div>
      </SettingsCard>
      {can(organization.role, 'projects.delete') ? <DeleteCard /> : null}
    </>
  );
}

function RenameCard() {
  const { project, reload } = useProject();
  const organization = useCurrentOrganization();
  const { handleAuthError } = useSession();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const form = useForm<UpdateProjectBody>({
    resolver: zodResolver(updateProjectBody),
    defaultValues: { name: project.name },
  });
  if (!organization) return null;
  const allowed = can(organization.role, 'projects.write');

  async function onSubmit(values: UpdateProjectBody) {
    setProblem(null);
    try {
      const updated = await api('PATCH', `/projects/${project.id}`, projectSchema, {
        body: values,
      });
      toast.success(`Renamed to ${updated.name}.`);
      await reload();
    } catch (error) {
      if (handleAuthError(error)) return;
      setProblem(applyApiError(error, form.setError, ['name']));
    }
  }

  return (
    <form noValidate onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
      <SettingsCard
        title="Project name"
        description="How the project appears in your dashboard."
        hint={allowed ? 'Up to 60 characters.' : "Your role can't rename projects."}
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
            maxLength={60}
            autoComplete="off"
            readOnly={!allowed}
            aria-readonly={!allowed}
          />
        </div>
      </SettingsCard>
    </form>
  );
}

/** Deleting needs the address typed in, as on Vercel; the address is then held 30 days. */
function DeleteCard() {
  const { project } = useProject();
  const { handleAuthError } = useSession();
  const router = useRouter();
  const confirmId = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const matches = typed.trim().toLowerCase() === project.slug;

  async function onDelete() {
    setBusy(true);
    setProblem(null);
    try {
      await api('DELETE', `/projects/${project.id}`, z.null());
      setOpen(false);
      toast.success(`${project.name} is deleted.`);
      router.replace(`/${project.organizationId}`);
    } catch (error) {
      if (handleAuthError(error)) return;
      setProblem({
        message: isApiError(error) ? error.message : 'Something went wrong.',
        requestId: isApiError(error) ? error.requestId : null,
        code: isApiError(error) ? error.code : null,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsCard
      title="Delete project"
      description={`Deletes this project for good. Its address stays reserved for this organization for ${SLUG_HOLD_DAYS} days, so nobody else can take it.`}
      action={
        <AlertDialog
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) {
              setTyped('');
              setProblem(null);
            }
          }}
        >
          <AlertDialogTrigger render={<Button size="sm" variant="destructive" />}>
            Delete project
          </AlertDialogTrigger>
          <AlertDialogContent>
            <form
              className="contents"
              onSubmit={(event) => {
                event.preventDefault();
                if (matches && !busy) void onDelete();
              }}
            >
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {project.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This can&apos;t be undone. Type the address{' '}
                  <strong className="font-mono text-foreground">{project.slug}</strong> to
                  confirm.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <FormAlert problem={problem} />
              <Field>
                <FieldLabel htmlFor={confirmId}>Address</FieldLabel>
                <Input
                  id={confirmId}
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoComplete="off"
                />
              </Field>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <Button type="submit" variant="destructive" disabled={!matches || busy}>
                  {busy ? <Spinner /> : null}
                  Delete project
                </Button>
              </AlertDialogFooter>
            </form>
          </AlertDialogContent>
        </AlertDialog>
      }
    />
  );
}
