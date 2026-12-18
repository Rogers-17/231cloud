import type { Metadata } from 'next';
import { OrganizationGeneral } from './organization-general';

export const metadata: Metadata = { title: 'Settings | 231Cloud' };

export default function OrganizationSettingsPage() {
  return <OrganizationGeneral />;
}
