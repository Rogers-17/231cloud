import type { Metadata } from 'next';
import { SessionsList } from './sessions-list';

export const metadata: Metadata = { title: 'Sessions | 231Cloud' };

export default function SessionsPage() {
  return <SessionsList />;
}
