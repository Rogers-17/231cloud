'use client';

import { can } from '@231cloud/contracts/organizations';
import {
  createProjectBody,
  projectSchema,
  slugAvailabilitySchema,
  type CreateProjectBody,
  type SlugAvailability,
} from '@231cloud/contracts/projects';
import {
  isValidSlug,
  normalizeSlug,
  SLUG_REASON_MESSAGES,
  SLUG_RULE_MESSAGE,
  suggestSlug,
} from '@231cloud/contracts/slugs';
import { Button, buttonVariants } from '@231cloud/ui/components/button';
import { Card, CardContent, CardFooter } from '@231cloud/ui/components/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@231cloud/ui/components/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@231cloud/ui/components/input-group';
import { toast } from '@231cloud/ui/components/sonner';
import { Spinner } from '@231cloud/ui/components/spinner';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckIcon, XIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { FormAlert } from '@/components/form-alert';
import { applyApiError, TextField, type FormProblem } from '@/components/form-fields';
import { useCurrentOrganization, useSession } from '@/components/session-provider';
import { api, isApiError } from '@/lib/api';
import { SITES_DOMAIN } from '@/lib/projects';

const CHECK_DELAY_MS = 400;

/** What the live check last said, and for which address (so an old answer is ignored). */
type Checked = { slug: string; result: SlugAvailability | 'error' };

export function NewProjectForm() {
  const organization = useCurrentOrganization();
  const { handleAuthError } = useSession();
  const router = useRouter();
  const slugId = useId();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [slugEdited, setSlugEdited] = useState(false);
  const [checked, setChecked] = useState<Checked | null>(null);
  const form = useForm<CreateProjectBody>({
    resolver: zodResolver(createProjectBody),
    defaultValues: { name: '', slug: '' },
  });
  const slug = normalizeSlug(useWatch({ control: form.control, name: 'slug' }));
  const name = useWatch({ control: form.control, name: 'name' });
  const organizationId = organization?.id ?? '';

  // The address follows the name until someone edits it.
  useEffect(() => {
    if (!slugEdited) form.setValue('slug', suggestSlug(name));
  }, [name, slugEdited, form]);

  // Live address check, debounced and cancelled when the address changes again.
  useEffect(() => {
    if (!organizationId || !isValidSlug(slug)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api(
        'GET',
        `/organizations/${organizationId}/project-slugs/availability?slug=${encodeURIComponent(slug)}`,
        slugAvailabilitySchema,
        { signal: controller.signal },
      ).then(
        (result) => setChecked({ slug, result }),
        (error: unknown) => {
          if (controller.signal.aborted || handleAuthError(error)) return;
          setChecked({ slug, result: 'error' });
        },
      );
    }, CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [organizationId, slug, handleAuthError]);

  if (!organization) return null;
  if (!can(organization.role, 'projects.write')) {
    return (
      <FormAlert
        problem={{
          message:
            "Your role in this organization can't create projects. Ask an owner, admin or editor.",
          requestId: null,
          code: 'FORBIDDEN',
        }}
      />
    );
  }

  const status = slugStatus(slug, checked);

  async function onSubmit(values: CreateProjectBody) {
    setProblem(null);
    try {
      const project = await api(
        'POST',
        `/organizations/${organizationId}/projects`,
        projectSchema,
        {
          body: values,
        },
      );
      toast.success(`${project.name} is created.`);
      router.push(`/${organizationId}/projects/${project.id}`);
    } catch (error) {
      if (handleAuthError(error)) return;
      if (isApiError(error) && error.code === 'SLUG_UNAVAILABLE') {
        setChecked(null);
      }
      setProblem(applyApiError(error, form.setError, ['name', 'slug']));
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      aria-label="New project"
    >
      <Card className="bg-background">
        <CardContent className="space-y-6">
          <FormAlert problem={problem} />
          <TextField
            control={form.control}
            name="name"
            label="Project name"
            maxLength={60}
            autoComplete="off"
          />
          <Controller
            control={form.control}
            name="slug"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid || undefined}>
                <FieldLabel htmlFor={slugId}>Address</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <InputGroupText>https://</InputGroupText>
                  </InputGroupAddon>
                  <InputGroupInput
                    {...field}
                    id={slugId}
                    maxLength={40}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="off"
                    aria-invalid={fieldState.invalid}
                    aria-describedby={`${slugId}-status ${slugId}-description`}
                    onChange={(event) => {
                      setSlugEdited(true);
                      field.onChange(event.target.value.toLowerCase());
                    }}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupText>.{SITES_DOMAIN}</InputGroupText>
                  </InputGroupAddon>
                </InputGroup>
                <p
                  id={`${slugId}-status`}
                  aria-live="polite"
                  className="flex min-h-5 items-center gap-1.5 text-sm"
                >
                  {status.kind === 'checking' ? (
                    <>
                      <Spinner className="size-3.5" /> Checking…
                    </>
                  ) : status.kind === 'available' ? (
                    <>
                      <CheckIcon aria-hidden className="size-4" /> Available
                    </>
                  ) : status.kind === 'unavailable' ? (
                    <>
                      <XIcon aria-hidden className="size-4" /> {status.message}
                    </>
                  ) : null}
                </p>
                <FieldDescription id={`${slugId}-description`}>
                  {SLUG_RULE_MESSAGE} Your site isn&apos;t public until you publish it.
                </FieldDescription>
                {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
              </Field>
            )}
          />
        </CardContent>
        <CardFooter className="justify-end gap-2 border-t pt-4">
          <Link
            href={`/${organizationId}`}
            className={buttonVariants({ variant: 'outline' })}
          >
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={form.formState.isSubmitting || status.kind === 'unavailable'}
          >
            {form.formState.isSubmitting ? <Spinner /> : null}
            Create project
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}

type SlugStatus =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'available' }
  | { kind: 'unavailable'; message: string };

/** The live check's state for the address as typed now. */
function slugStatus(slug: string, checked: Checked | null): SlugStatus {
  if (!slug) return { kind: 'idle' };
  if (!isValidSlug(slug)) return { kind: 'unavailable', message: SLUG_RULE_MESSAGE };
  if (!checked || checked.slug !== slug) return { kind: 'checking' };
  if (checked.result === 'error') return { kind: 'idle' };
  if (checked.result.available) return { kind: 'available' };
  return {
    kind: 'unavailable',
    message: SLUG_REASON_MESSAGES[checked.result.reason ?? 'taken'],
  };
}
