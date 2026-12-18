import { describe, expect, it } from 'vitest';
import { DEFAULT_AFTER_SIGN_IN, safeNextPath, signInUrl } from '@/lib/safe-next';

describe('safeNextPath', () => {
  it.each([
    ['/account', '/account'],
    ['/account/sessions?tab=1#top', '/account/sessions?tab=1#top'],
    [
      '/0190a1b2-0000-7000-8000-000000000000/settings',
      '/0190a1b2-0000-7000-8000-000000000000/settings',
    ],
    ['/a/../account', '/account'],
  ])('keeps a path on this site: %s', (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    [null],
    [undefined],
    [''],
    ['account'],
    ['//evil.example'],
    ['//evil.example/path'],
    ['/\\evil.example'],
    ['\\\\evil.example'],
    ['/\t/evil.example'],
    ['/\n/evil.example'],
    ['https://evil.example'],
    ['http:evil.example'],
    ['javascript:alert(1)'],
    ['data:text/html,hi'],
    [`/${'a'.repeat(3000)}`],
    ['/sign-in'],
    ['/sign-up?next=/x'],
    ['/reset-password'],
  ])('refuses %j and falls back to the dashboard', (input) => {
    expect(safeNextPath(input)).toBe(DEFAULT_AFTER_SIGN_IN);
  });
});

describe('signInUrl', () => {
  it('carries the page in `next`', () => {
    expect(signInUrl('/account?x=1')).toBe('/sign-in?next=%2Faccount%3Fx%3D1');
  });

  it('leaves `next` out for the dashboard and for unsafe values', () => {
    expect(signInUrl('/dashboard')).toBe('/sign-in');
    expect(signInUrl('//evil.example')).toBe('/sign-in');
  });
});
