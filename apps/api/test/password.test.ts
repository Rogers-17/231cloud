import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  needsRehash,
  passwordProblem,
  verifyPassword,
} from '../src/auth/password.ts';
import { csrfTokenFor, safeEqual } from '../src/auth/tokens.ts';

describe('password hashing', () => {
  it('uses Argon2id with m=19 MiB, t=2, p=1 and verifies', async () => {
    const hash = await hashPassword('a long test password');
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await verifyPassword(hash, 'a long test password')).toBe(true);
    expect(await verifyPassword(hash, 'a long test passworD')).toBe(false);
    expect(needsRehash(hash)).toBe(false);
  });

  it('treats non-Argon2 values as wrong, never as an error', async () => {
    expect(await verifyPassword('!no-password-set', '!no-password-set')).toBe(false);
    expect(await verifyPassword('$argon2id$garbage', 'anything')).toBe(false);
    expect(needsRehash('$argon2id$v=19$m=4096,t=3,p=1$abc$def')).toBe(true);
  });

  it('refuses common passwords (any case) and the email address', () => {
    expect(passwordProblem('Password1234', 'x@example.com')).toBe(
      'This password is too common. Choose another.',
    );
    expect(passwordProblem('Kollie@Example.com', 'kollie@example.com')).toBe(
      "Don't use your email address as your password.",
    );
    expect(passwordProblem('ma-kollie-cookshop-2026', 'kollie@example.com')).toBeNull();
  });
});

describe('CSRF tokens', () => {
  it('differ per session and per secret, and compare in constant time', () => {
    const a = csrfTokenFor('secret-one-0123456789abcdef012345', 'session-a');
    expect(csrfTokenFor('secret-one-0123456789abcdef012345', 'session-a')).toBe(a);
    expect(csrfTokenFor('secret-one-0123456789abcdef012345', 'session-b')).not.toBe(a);
    expect(csrfTokenFor('secret-two-0123456789abcdef012345', 'session-a')).not.toBe(a);
    expect(safeEqual(a, a)).toBe(true);
    expect(safeEqual(a, `${a}x`)).toBe(false);
  });
});
