'use client';

import {
  newPasswordSchema,
  PASSWORD_MIN_LENGTH,
  passwordResetDoneSchema,
} from '@231cloud/contracts/auth';
import { Button, buttonVariants } from '@231cloud/ui/components/button';
import { FieldGroup } from '@231cloud/ui/components/field';
import { Skeleton } from '@231cloud/ui/components/skeleton';
import { Spinner } from '@231cloud/ui/components/spinner';
import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheckIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthHeading } from '@/components/auth-heading';
import { FormAlert } from '@/components/form-alert';
import { applyApiError, PasswordField, type FormProblem } from '@/components/form-fields';
import { useLinkToken } from '@/components/use-link-token';
import { api } from '@/lib/api';

const formSchema = z
  .object({ password: newPasswordSchema, confirm: z.string() })
  .refine((values) => values.password === values.confirm, {
    path: ['confirm'],
    message: "The passwords don't match.",
  });
type Values = z.infer<typeof formSchema>;

export function ResetPasswordForm() {
  const token = useLinkToken();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [done, setDone] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(formSchema),
    defaultValues: { password: '', confirm: '' },
  });

  async function onSubmit(values: Values) {
    if (!token) return;
    setProblem(null);
    try {
      await api('POST', '/auth/password-reset/confirm', passwordResetDoneSchema, {
        body: { token, password: values.password },
      });
      setDone(true);
    } catch (error) {
      setProblem(applyApiError(error, form.setError, ['password']));
    }
  }

  if (token === undefined) return <Skeleton className="h-64 w-full" />;

  if (token === null) {
    return (
      <div className="text-center">
        <AuthHeading title="This link is incomplete">
          Open the link from the email again, or ask for a new one.
        </AuthHeading>
        <Link href="/forgot-password" className={buttonVariants({ className: 'w-full' })}>
          Send a new link
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div role="status" className="text-center">
        <CircleCheckIcon aria-hidden className="mx-auto mb-6 size-10 text-success" />
        <AuthHeading title="Password changed">
          For your safety we signed you out on every device. Sign in with your new
          password.
        </AuthHeading>
        <Link href="/sign-in" className={buttonVariants({ className: 'w-full' })}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <>
      <AuthHeading title="Choose a new password" />
      <form
        method="post"
        noValidate
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
        className="space-y-6"
      >
        <FormAlert problem={problem} />
        {problem?.code === 'TOKEN_INVALID' ? (
          <p className="text-sm">
            <Link
              href="/forgot-password"
              className="text-link underline underline-offset-4"
            >
              Send a new link
            </Link>
          </p>
        ) : null}
        <FieldGroup>
          <PasswordField
            control={form.control}
            name="password"
            label="New password"
            autoComplete="new-password"
            description={`At least ${PASSWORD_MIN_LENGTH} characters.`}
            autoFocus
          />
          <PasswordField
            control={form.control}
            name="confirm"
            label="Type it again"
            autoComplete="new-password"
          />
        </FieldGroup>
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null}
          Change password
        </Button>
      </form>
    </>
  );
}
