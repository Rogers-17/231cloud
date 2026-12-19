import { describe, expect, it } from 'vitest';
import { colour, contrast, LOOKS } from './tokens.ts';

/** Text must reach 4.5:1 (WCAG 1.4.3); field borders, focus rings and status dots 3:1 (1.4.11). */
const TEXT: [fg: string, bg: string][] = [
  ['--foreground', '--background'],
  ['--card-foreground', '--card'],
  ['--popover-foreground', '--popover'],
  ['--muted-foreground', '--background'],
  ['--muted-foreground', '--muted'],
  ['--muted-foreground', '--card'],
  // Group headings and hints in popovers, menus and the command menu.
  ['--muted-foreground', '--popover'],
  ['--muted-foreground', '--accent'],
  ['--primary-foreground', '--primary'],
  ['--secondary-foreground', '--secondary'],
  ['--accent-foreground', '--accent'],
  ['--link', '--background'],
  ['--link', '--card'],
  ['--destructive', '--background'],
  ['--destructive', '--card'],
  ['--success', '--background'],
  ['--warning', '--background'],
  ['--info', '--background'],
  ['--sidebar-foreground', '--sidebar'],
  ['--sidebar-primary-foreground', '--sidebar-primary'],
  ['--sidebar-accent-foreground', '--sidebar-accent'],
  ['--foreground', '--page'],
];

const NON_TEXT: [fg: string, bg: string][] = [
  ['--input', '--background'],
  ['--input', '--card'],
  ['--ring', '--background'],
  ['--ring', '--card'],
  ['--status-live', '--card'],
  ['--status-building', '--card'],
  ['--status-failed', '--card'],
  ['--status-queued', '--card'],
  ['--chart-1', '--card'],
  ['--chart-2', '--card'],
  ['--chart-3', '--card'],
  ['--chart-4', '--card'],
  ['--chart-5', '--card'],
];

describe.each(LOOKS)('contrast in the %s look (WCAG 2.2 AA)', (look) => {
  it.each(TEXT)('%s on %s reaches 4.5:1', (fg, bg) => {
    expect(contrast(colour(look, fg), colour(look, bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(NON_TEXT)('%s on %s reaches 3:1', (fg, bg) => {
    expect(contrast(colour(look, fg), colour(look, bg))).toBeGreaterThanOrEqual(3);
  });
});

describe.each(['brand-light', 'brand-dark'] as const)('%s highlight badge', (look) => {
  it('reaches 4.5:1', () => {
    expect(
      contrast(colour(look, '--highlight-foreground'), colour(look, '--highlight')),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe('the contrast helper', () => {
  it('matches the brand guide figures', () => {
    expect(contrast('#14182b', '#ffffff')).toBeCloseTo(17.6, 1);
    expect(contrast('#ffffff', '#b93e14')).toBeCloseTo(5.6, 1);
    expect(contrast('#f2b705', '#ffffff')).toBeCloseTo(1.8, 1);
  });
});
