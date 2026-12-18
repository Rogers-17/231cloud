'use client';

import { Spinner } from '@231cloud/ui/components/spinner';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useSession } from '@/components/session-provider';
import { chooseOrganization, readLastOrganization } from '@/lib/org-choice';

/** `/dashboard`: opens the last organization used, or the personal one. */
export default function DashboardPage() {
  const router = useRouter();
  const { me, organizations } = useSession();

  useEffect(() => {
    const id = chooseOrganization(
      organizations,
      readLastOrganization(),
      me.personalOrganizationId,
    );
    router.replace(`/${id}`);
  }, [router, me.personalOrganizationId, organizations]);

  return (
    <main id="main" className="flex flex-1 items-center justify-center p-8">
      <Spinner className="size-6" aria-label="Opening your dashboard" />
    </main>
  );
}
