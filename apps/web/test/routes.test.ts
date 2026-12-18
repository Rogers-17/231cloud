import { describe, expect, it } from 'vitest';
import { PUBLIC_PATHS, routeDecision } from '@/lib/routes';

describe('routeDecision (proxy.ts)', () => {
  it.each([...PUBLIC_PATHS])('lets anyone open %s', (path) => {
    const signedOutOnly = ['/', '/sign-in', '/sign-up'];
    expect(routeDecision(path, '', false)).toEqual({ kind: 'continue' });
    if (!signedOutOnly.includes(path)) {
      expect(routeDecision(path, '', true)).toEqual({ kind: 'continue' });
    }
  });

  it('sends signed-out people to sign-in, remembering the page', () => {
    expect(routeDecision('/account', '?x=1', false)).toEqual({
      kind: 'redirect',
      location: '/sign-in?next=%2Faccount%3Fx%3D1',
    });
    expect(routeDecision('/dashboard', '', false)).toEqual({
      kind: 'redirect',
      location: '/sign-in',
    });
    expect(routeDecision('/0190a1b2-0000-7000-8000-000000000000', '', false)).toEqual({
      kind: 'redirect',
      location: '/sign-in?next=%2F0190a1b2-0000-7000-8000-000000000000',
    });
  });

  it('treats a trailing slash like the page itself', () => {
    expect(routeDecision('/sign-in/', '', false)).toEqual({ kind: 'continue' });
    expect(routeDecision('/account/', '', false)).toEqual({
      kind: 'redirect',
      location: '/sign-in?next=%2Faccount',
    });
  });

  it('sends signed-in people from the landing and sign-in pages to the dashboard', () => {
    for (const path of ['/', '/sign-in', '/sign-up']) {
      expect(routeDecision(path, '', true)).toEqual({
        kind: 'redirect',
        location: '/dashboard',
      });
    }
  });

  it('honours a safe `next` on sign-in and ignores an unsafe one', () => {
    expect(routeDecision('/sign-in', '?next=%2Faccount', true)).toEqual({
      kind: 'redirect',
      location: '/account',
    });
    expect(routeDecision('/sign-in', '?next=%2F%2Fevil.example', true)).toEqual({
      kind: 'redirect',
      location: '/dashboard',
    });
  });

  it('lets signed-in people through to the app', () => {
    expect(routeDecision('/account', '', true)).toEqual({ kind: 'continue' });
    expect(routeDecision('/dashboard', '', true)).toEqual({ kind: 'continue' });
  });
});
