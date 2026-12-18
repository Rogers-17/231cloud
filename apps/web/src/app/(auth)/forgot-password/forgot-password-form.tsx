'use client';

import { checkEmailSchema, passwordResetBody } from '@231cloud/contracts/auth';
import { Button } from '@231cloud/ui/components/button';
import { FieldGroup } from '@231cloud/ui/components/field';
import { Spinner } from '@231cloud/ui/components/spinner';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { AuthHeading } from '@/components/auth-heading';
import { CheckEmail } from '@/components/check-email';
import { FormAlert } from '@/components/form-alert';
import { applyApiError, TextField, type FormProblem } from '@/components/form-fields';
import { api } from '@/lib/api';

type Values = z.infer<typeof passwordResetBody>;

export function ForgotPasswordForm() {
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(passwordResetBody),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: Values) {
    setProblem(null);
    try {
      await api('POST', '/auth/password-reset', checkEmailSchema, { body: values });
      setSentTo(values.email);
    } catch (error) {
      setProblem(applyApiError(error, form.setError, ['email']));
    }
  }

  if (sentTo) {
    return (
      <CheckEmail>
        If there&apos;s an account for{' '}
        <strong className="text-foreground">{sentTo}</strong>, we sent it a link to choose
        a new password. The link works for 1 hour.
      </CheckEmail>
    );
  }

  return (
    <>
      <AuthHeading title="Forgot your password?">
        Enter your email and we&apos;ll send you a link to choose a new one.
      </AuthHeading>
      <form
        method="post"
        noValidate
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
        className="space-y-6"
      >
        <FormAlert problem={problem} />
        <FieldGroup>
          <TextField
            control={form.control}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoFocus
          />
        </FieldGroup>
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null}
          Send reset link
        </Button>
      </form>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Remembered it?{' '}
        <Link href="/sign-in" className="text-link underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </>
  );
}
