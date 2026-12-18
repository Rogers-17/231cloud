'use client';

import { checkEmailSchema, emailVerifiedSchema } from '@231cloud/contracts/auth';
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from '@231cloud/ui/components/alert';
import { Button } from '@231cloud/ui/components/button';
import { toast } from '@231cloud/ui/components/sonner';
import { Spinner } from '@231cloud/ui/components/spinner';
import { MailWarningIcon } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';
import { api, isApiError } from '@/lib/api';
import { useSession } from './session-provider';

/** Until the email is confirmed, sites can be drafted but not published (ACC-1). */
export function VerifyBanner() {
  const { me, refresh, handleAuthError } = useSession();
  const [sending, setSending] = useState(false);
  if (me.user.emailVerified) return null;

  async function resend() {
    setSending(true);
    try {
      const result = await api(
        'POST',
        '/auth/verify-email/resend',
        z.union([checkEmailSchema, emailVerifiedSchema]),
      );
      if ('emailVerified' in result) {
        toast.success('Your email is already confirmed.');
        await refresh();
      } else {
        toast.success(`We sent a new link to ${me.user.email}.`);
      }
    } catch (error) {
      if (handleAuthError(error)) return;
      toast.error(isApiError(error) ? error.message : 'Something went wrong.');
    } finally {
      setSending(false);
    }
  }

  return (
    <Alert className="mb-6">
      <MailWarningIcon />
      <AlertTitle>Confirm your email to publish sites</AlertTitle>
      <AlertDescription>
        We sent a link to {me.user.email}. You can set things up in the meantime.
      </AlertDescription>
      <AlertAction>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void resend()}
          disabled={sending}
        >
          {sending ? <Spinner /> : null}
          Resend email
        </Button>
      </AlertAction>
    </Alert>
  );
}
