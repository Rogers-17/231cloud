'use client';

import { loginBody, meSchema, type LoginBody } from '@231cloud/contracts/auth';
import { Button } from '@231cloud/ui/components/button';
import { FieldGroup } from '@231cloud/ui/components/field';
import { Spinner } from '@231cloud/ui/components/spinner';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthHeading } from '@/components/auth-heading';
import { FormAlert } from '@/components/form-alert';
import {
  applyApiError,
  PasswordField,
  TextField,
  type FormProblem,
} from '@/components/form-fields';
import { api, setCsrfToken } from '@/lib/api';
import { safeNextPath } from '@/lib/safe-next';

export function SignInForm() {
  const router = useRouter();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const form = useForm<LoginBody>({
    resolver: zodResolver(loginBody),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginBody) {
    setProblem(null);
    try {
      const me = await api('POST', '/auth/login', meSchema, { body: values });
      setCsrfToken(me.csrfToken);
      const next = new URLSearchParams(window.location.search).get('next');
      router.replace(safeNextPath(next));
    } catch (error) {
      form.resetField('password');
      setProblem(applyApiError(error, form.setError, ['email', 'password']));
    }
  }

  return (
    <>
      <AuthHeading title="Sign in to 231Cloud" />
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
          <PasswordField
            control={form.control}
            name="password"
            label="Password"
            autoComplete="current-password"
            labelAction={
              <Link
                href="/forgot-password"
                className="text-sm text-link underline underline-offset-4"
              >
                Forgot password?
              </Link>
            }
          />
        </FieldGroup>
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null}
          Sign in
        </Button>
      </form>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to 231Cloud?{' '}
        <Link href="/sign-up" className="text-link underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </>
  );
}
