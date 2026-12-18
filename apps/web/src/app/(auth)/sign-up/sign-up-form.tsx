'use client';

import {
  checkEmailSchema,
  PASSWORD_MIN_LENGTH,
  registerBody,
  type RegisterBody,
} from '@231cloud/contracts/auth';
import { Button } from '@231cloud/ui/components/button';
import { FieldGroup } from '@231cloud/ui/components/field';
import { Spinner } from '@231cloud/ui/components/spinner';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthHeading } from '@/components/auth-heading';
import { CheckEmail } from '@/components/check-email';
import { FormAlert } from '@/components/form-alert';
import {
  applyApiError,
  PasswordField,
  TextField,
  type FormProblem,
} from '@/components/form-fields';
import { api } from '@/lib/api';

export function SignUpForm() {
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<RegisterBody>({
    resolver: zodResolver(registerBody),
    defaultValues: { name: '', email: '', password: '' },
  });

  async function onSubmit(values: RegisterBody) {
    setProblem(null);
    try {
      await api('POST', '/auth/register', checkEmailSchema, { body: values });
      setSentTo(values.email);
    } catch (error) {
      setProblem(applyApiError(error, form.setError, ['name', 'email', 'password']));
    }
  }

  if (sentTo) {
    return (
      <CheckEmail>
        We sent a link to <strong className="text-foreground">{sentTo}</strong>. Open it
        to confirm your email; it works for 24 hours.
      </CheckEmail>
    );
  }

  return (
    <>
      <AuthHeading title="Create your 231Cloud account">
        Free to start. Build a site, publish it in seconds.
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
            name="name"
            label="Your name"
            autoComplete="name"
            autoFocus
          />
          <TextField
            control={form.control}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
          />
          <PasswordField
            control={form.control}
            name="password"
            label="Password"
            autoComplete="new-password"
            description={`At least ${PASSWORD_MIN_LENGTH} characters. A short sentence is easy to remember.`}
          />
        </FieldGroup>
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null}
          Create account
        </Button>
      </form>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/sign-in" className="text-link underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </>
  );
}
