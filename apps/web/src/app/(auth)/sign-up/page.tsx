import type { Metadata } from 'next';
import { SignUpForm } from './sign-up-form';

export const metadata: Metadata = { title: 'Create your account | 231Cloud' };

export default function SignUpPage() {
  return <SignUpForm />;
}
