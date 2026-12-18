import { z } from 'zod';

/**
 * Site addresses: `<slug>.site.231cloud.online` (X-13, PUB-1). 3–40 characters, lowercase
 * letters, digits and single hyphens, starting and ending with a letter or digit. No `--`,
 * so punycode labels (`xn--…`) can't be made. PostgreSQL checks the same rule.
 */
export const SLUG_MIN_LENGTH = 3;
export const SLUG_MAX_LENGTH = 40;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

export const SLUG_RULE_MESSAGE = '3–40 lowercase letters, numbers or single hyphens.';

/** After a project is deleted, its address stays held this long for other organizations. */
export const SLUG_HOLD_DAYS = 30;

/**
 * Addresses nobody can take: our own services, words used to trick people, and the brand.
 * A takedown adds more in `slug_reservations`. Owner-approved list (docs/DECISIONS.md X-22).
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  // Platform and infrastructure
  'www', 'app', 'api', 'admin', 'administrator', 'root', 'mail', 'email', 'smtp', 'imap',
  'pop', 'ftp', 'ns1', 'ns2', 'ns3', 'ns4', 'dns', 'cdn', 'static', 'assets', 'media',
  'img', 'images', 'files', 'status', 'support', 'help', 'docs', 'blog', 'dashboard',
  'account', 'accounts', 'login', 'signin', 'sign-in', 'signup', 'sign-up', 'register',
  'auth', 'oauth', 'sso', 'billing', 'pay', 'payment', 'payments', 'checkout', 'invoice',
  'invoices', 'secure', 'security', 'abuse', 'postmaster', 'hostmaster', 'webmaster',
  'noreply', 'no-reply', 'site', 'sites', 'preview', 'previews', 'test', 'staging', 'dev',
  'demo', 'internal', 'system', 'new', 'settings',
  // Brand and words used in phishing
  '231cloud', 'cloud231', 'official', 'gov', 'government', 'bank', 'banking', 'wallet',
  'verify', 'verification',
]); // prettier-ignore

/** Trims and lowercases what someone typed. Validation happens separately. */
export function normalizeSlug(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && !slug.includes('--');
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}

/**
 * An address suggested from a project name: "Kollie's Cookshop" → `kollies-cookshop`,
 * "Café Liberté" → `cafe-liberte`. May still be too short or reserved: check it.
 */
export function suggestSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/, '');
}

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_PATTERN, SLUG_RULE_MESSAGE)
  .refine((slug) => !slug.includes('--'), SLUG_RULE_MESSAGE)
  .meta({ description: SLUG_RULE_MESSAGE, example: 'kollies-cookshop' });

/** Why an address can't be used. `taken` never says by whom. */
export const SLUG_UNAVAILABLE_REASONS = ['invalid', 'reserved', 'taken'] as const;
export type SlugUnavailableReason = (typeof SLUG_UNAVAILABLE_REASONS)[number];

export const SLUG_REASON_MESSAGES: Readonly<Record<SlugUnavailableReason, string>> = {
  invalid: SLUG_RULE_MESSAGE,
  reserved: 'That address is reserved. Try another.',
  taken: 'That address is taken. Try another.',
};
