import { buttonVariants } from '@231cloud/ui/components/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@231cloud/ui/components/empty';
import Link from 'next/link';
import { PageContainer } from './app-frame';

/**
 * Shown for an organization the person isn't a member of, an unknown id or a malformed one:
 * the same message for all three, like the API's 404, so it gives nothing away.
 */
export function OrgNotFound() {
  return (
    <PageContainer>
      <Empty>
        <EmptyHeader>
          <EmptyTitle>
            <h1 className="text-lg font-semibold">Organization not found</h1>
          </EmptyTitle>
          <EmptyDescription>
            Check the address, or ask the team&apos;s owner whether you&apos;re a member.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link href="/dashboard" className={buttonVariants({ variant: 'outline' })}>
            Go to your dashboard
          </Link>
        </EmptyContent>
      </Empty>
    </PageContainer>
  );
}
