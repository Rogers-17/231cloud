import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { colour, LOOKS, rawToken, TOKENS_CSS } from './tokens.ts';

/** Every variable shadcn/ui components and our Tailwind theme read. */
const REQUIRED = [
  '--background',
  '--foreground',
  '--card',
  '--card-foreground',
  '--popover',
  '--popover-foreground',
  '--primary',
  '--primary-foreground',
  '--secondary',
  '--secondary-foreground',
  '--muted',
  '--muted-foreground',
  '--accent',
  '--accent-foreground',
  '--destructive',
  '--destructive-foreground',
  '--border',
  '--input',
  '--ring',
  '--brand',
  '--brand-foreground',
  '--link',
  '--page',
  '--chart-1',
  '--chart-2',
  '--chart-3',
  '--chart-4',
  '--chart-5',
  '--sidebar',
  '--sidebar-foreground',
  '--sidebar-primary',
  '--sidebar-primary-foreground',
  '--sidebar-accent',
  '--sidebar-accent-foreground',
  '--sidebar-border',
  '--sidebar-ring',
  '--status-live',
  '--status-building',
  '--status-failed',
  '--status-queued',
  '--success',
  '--warning',
  '--info',
];

const dir = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

describe('tokens', () => {
  it.each(LOOKS)('defines every shadcn/ui colour variable in the %s look', (look) => {
    for (const name of REQUIRED) expect(() => colour(look, name), name).not.toThrow();
  });

  it('defines the radius and fonts', () => {
    for (const name of ['--radius', '--font-body', '--font-code', '--font-display']) {
      expect(rawToken('app-light', name), name).toBeDefined();
    }
  });

  it('uses the .dark class, not the old data-theme attribute', () => {
    expect(TOKENS_CSS).not.toContain('data-theme');
  });
});

describe('components use tokens only', () => {
  const sources = [
    ...readdirSync(dir('../src/components')).map((f) => dir(`../src/components/${f}`)),
    dir('../src/styles/globals.css'),
  ];

  it.each(sources)('%s has no raw colour values', (file) => {
    const text = readFileSync(file, 'utf8');
    expect(text.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/gi) ?? []).toEqual([]);
  });
});
