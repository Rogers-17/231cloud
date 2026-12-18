'use client';

import { Button } from '@231cloud/ui/components/button';
import { Kbd, KbdGroup } from '@231cloud/ui/components/kbd';
import { LogoMark } from '@231cloud/ui/components/logo';
import { SearchIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { chooseOrganization, readLastOrganization } from '@/lib/org-choice';
import { CreateTeamDialog } from './create-team-dialog';
import { OrgSwitcher } from './org-switcher';
import { useSession } from './session-provider';
import { UserMenu } from './user-menu';

const CommandMenu = dynamic(() => import('./command-menu'), { ssr: false });

function isApplePlatform(): boolean {
  return /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);
}

/**
 * The signed-in frame (X-17): top bar with the logo, organization switcher, command menu
 * and avatar menu. Pages below it add their own tabs or headings.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const { me, organizations } = useSession();
  const params = useParams<{ orgId?: string }>();
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandLoaded, setCommandLoaded] = useState(false);
  const [createTeamOpen, setCreateTeamOpen] = useState(false);

  const currentId =
    organizations.find((org) => org.id === params.orgId)?.id ??
    chooseOrganization(organizations, readLastOrganization(), me.personalOrganizationId);
  const current = organizations.find((org) => org.id === currentId) ?? organizations[0];

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setCommandLoaded(true);
        setCommandOpen((open) => !open);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function openCommandMenu() {
    setCommandLoaded(true);
    setCommandOpen(true);
  }

  const apple = isApplePlatform();

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <header className="bg-background">
        <div className="flex h-16 items-center gap-1 px-4 sm:gap-2 sm:px-6">
          <Link
            href="/dashboard"
            aria-label="231Cloud dashboard"
            className="shrink-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LogoMark className="size-7" />
          </Link>
          <span aria-hidden className="px-1 text-xl font-light text-border select-none">
            /
          </span>
          {current ? (
            <OrgSwitcher current={current} onCreateTeam={() => setCreateTeamOpen(true)} />
          ) : null}
          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={openCommandMenu}
              className="hidden w-44 justify-between font-normal text-muted-foreground md:flex"
            >
              Search…
              <KbdGroup>
                <Kbd>{apple ? '⌘' : 'Ctrl'}</Kbd>
                <Kbd>K</Kbd>
              </KbdGroup>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={openCommandMenu}
              className="md:hidden"
              aria-label="Open command menu"
            >
              <SearchIcon />
            </Button>
            <UserMenu />
          </div>
        </div>
      </header>
      {children}
      {commandLoaded && current ? (
        <CommandMenu
          open={commandOpen}
          onOpenChange={setCommandOpen}
          currentOrgId={current.id}
          onCreateTeam={() => setCreateTeamOpen(true)}
        />
      ) : null}
      <CreateTeamDialog open={createTeamOpen} onOpenChange={setCreateTeamOpen} />
    </div>
  );
}

/** Centred content column, as on the Vercel dashboard. */
export function PageContainer({ children }: { children: ReactNode }) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 outline-none sm:px-6"
    >
      {children}
    </main>
  );
}
