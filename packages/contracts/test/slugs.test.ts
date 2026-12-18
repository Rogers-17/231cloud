import { describe, expect, it } from 'vitest';
import { createProjectBody } from '../src/projects.ts';
import {
  isReservedSlug,
  isValidSlug,
  normalizeSlug,
  RESERVED_SLUGS,
  slugSchema,
  suggestSlug,
} from '../src/slugs.ts';

describe('slug rules', () => {
  it.each(['abc', 'kollies-cookshop', 'a1b', '231-tailors', 'x'.repeat(40), 'a-b-c'])(
    'accepts %s',
    (slug) => {
      expect(isValidSlug(slug)).toBe(true);
      expect(slugSchema.safeParse(slug).success).toBe(true);
    },
  );

  it.each([
    '',
    'ab',
    'x'.repeat(41),
    '-abc',
    'abc-',
    'my--site',
    'xn--abc',
    'my site',
    'my_site',
    'my.site',
    'café',
    'ABC',
  ])('rejects %j', (slug) => {
    expect(isValidSlug(slug)).toBe(false);
  });

  it('normalizes case and spaces before validating', () => {
    expect(normalizeSlug('  Kollies-Cookshop ')).toBe('kollies-cookshop');
    expect(slugSchema.parse('  Kollies-Cookshop ')).toBe('kollies-cookshop');
    expect(createProjectBody.parse({ name: ' Sample ', slug: 'ABC' })).toEqual({
      name: 'Sample',
      slug: 'abc',
    });
  });

  it('reserves platform, brand and phishing words, all valid slugs themselves', () => {
    for (const slug of ['www', 'admin', 'api', '231cloud', 'bank', 'verify', 'new']) {
      expect(isReservedSlug(slug)).toBe(true);
    }
    expect(isReservedSlug('kollies-cookshop')).toBe(false);
    for (const slug of RESERVED_SLUGS) {
      expect(isValidSlug(slug), slug).toBe(true);
    }
  });
});

describe('suggestSlug', () => {
  it.each([
    ["Kollie's Cookshop", 'kollies-cookshop'],
    ['Café Liberté', 'cafe-liberte'],
    ['  Monrovia   Tailors & Sons!  ', 'monrovia-tailors-sons'],
    ['231 Tech Hub', '231-tech-hub'],
    ['Mama’s Kitchen', 'mamas-kitchen'],
    ['---', ''],
  ])('%j → %j', (name, slug) => {
    expect(suggestSlug(name)).toBe(slug);
  });

  it('cuts long names to 40 characters without a trailing hyphen', () => {
    const slug = suggestSlug('The Very Long Name Of A Monrovia Business Here Today');
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith('-')).toBe(false);
    expect(isValidSlug(slug)).toBe(true);
  });
});
