import type { Metadata } from 'next';
import { AccountGeneral } from './account-general';

export const metadata: Metadata = { title: 'Account settings | 231Cloud' };

export default function AccountPage() {
  return <AccountGeneral />;
}
