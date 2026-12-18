import type { Metadata } from 'next';
import { ResetPasswordForm } from './reset-password-form';

export const metadata: Metadata = { title: 'Choose a new password | 231Cloud' };

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
