'use client';

import { cn } from '@231cloud/ui/lib/utils';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export interface NavLink {
  href: string;
  label: string;
  /** Active only on this exact path (the overview), not on everything under it. */
  exact?: boolean;
}

export function isActive(pathname: string, link: NavLink): boolean {
  if (link.exact) return pathname === link.href;
  return pathname === link.href || pathname.startsWith(`${link.href}/`);
}

/**
 * The underlined tabs under the top bar. Written by us (docs/CONVENTIONS.md §6): these are
 * page links, and Base UI's Tabs are for panels on one page.
 */
export function TabNav({ links, label }: { links: NavLink[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="-mb-px flex gap-1 overflow-x-auto px-2 sm:px-4">
      {links.map((link) => {
        const active = isActive(pathname, link);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex h-12 shrink-0 items-center rounded-none px-3 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:text-foreground',
              'after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full',
              'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
              active && 'text-foreground after:bg-foreground',
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * The sub-menu of settings pages: a column on wide screens, a row of links on phones.
 * Written by us, from the same links as `TabNav`.
 */
export function SettingsNav({ links, label }: { links: NavLink[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={label}
      className="flex gap-1 overflow-x-auto md:w-52 md:shrink-0 md:flex-col"
    >
      {links.map((link) => {
        const active = isActive(pathname, link);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-9 shrink-0 items-center rounded-md px-3 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
              active && 'bg-muted font-medium text-foreground',
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
