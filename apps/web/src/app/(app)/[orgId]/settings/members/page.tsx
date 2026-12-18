import type { Metadata } from 'next';
import { MembersList } from './members-list';

export const metadata: Metadata = { title: 'Members | 231Cloud' };

export default function MembersPage() {
  return <MembersList />;
}
