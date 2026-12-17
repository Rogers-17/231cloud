import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The four places tokens apply: app and brand looks, light and dark. */
export const LOOKS = ['app-light', 'app-dark', 'brand-light', 'brand-dark'] as const;
export type Look = (typeof LOOKS)[number];

/**
 * Which rule blocks apply, strongest first. A `.brand` element inside `html.dark` gets its
 * own `.dark .brand` and `.brand` values, and inherits the rest from `.dark` and `:root`.
 */
const CHAIN: Record<Look, string[]> = {
  'app-light': [':root'],
  'app-dark': ['.dark', ':root'],
  'brand-light': ['.brand', ':root'],
  'brand-dark': ['.dark .brand', '.brand', '.dark', ':root'],
};

export const TOKENS_CSS = readFileSync(
  fileURLToPath(new URL('../src/tokens.css', import.meta.url)),
  'utf8',
);

function parseBlocks(css: string): Map<string, Map<string, string>> {
  const blocks = new Map<string, Map<string, string>>();
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of withoutComments.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const selector = (match[1] ?? '').trim();
    const declarations = new Map<string, string>();
    for (const decl of (match[2] ?? '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      declarations.set(decl[1] ?? '', (decl[2] ?? '').trim().replace(/\s+/g, ' '));
    }
    blocks.set(selector, declarations);
  }
  return blocks;
}

const BLOCKS = parseBlocks(TOKENS_CSS);

/** The raw value of a custom property in a look, before `var()` is resolved. */
export function rawToken(look: Look, name: string): string | undefined {
  for (const selector of CHAIN[look]) {
    const value = BLOCKS.get(selector)?.get(name);
    if (value !== undefined) return value;
  }
  return undefined;
}

/** A colour token resolved to `#rrggbb` (follows `var()` references). */
export function colour(look: Look, name: string): string {
  let value = rawToken(look, name);
  for (let depth = 0; value?.startsWith('var(') && depth < 10; depth++) {
    value = rawToken(look, value.slice(4, -1).trim());
  }
  if (!value || !/^#[0-9a-f]{6}$/i.test(value)) {
    throw new Error(`${look}: ${name} is not a 6-digit hex colour (${value})`);
  }
  return value.toLowerCase();
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.2 contrast ratio between two colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
