import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, createNonce } from '@/lib/csp';

function directives(policy: string): Map<string, string> {
  return new Map(
    policy.split(';').map((part) => {
      const [name = '', ...values] = part.trim().split(/\s+/);
      return [name, values.join(' ')];
    }),
  );
}

describe('contentSecurityPolicy', () => {
  const production = directives(
    contentSecurityPolicy({ nonce: 'abc123', dev: false, upgradeInsecureRequests: true }),
  );
  const development = directives(
    contentSecurityPolicy({ nonce: 'abc123', dev: true, upgradeInsecureRequests: false }),
  );

  it('only runs scripts carrying the nonce, never inline or eval in production', () => {
    const scripts = production.get('script-src') ?? '';
    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain('unsafe-inline');
    expect(scripts).not.toContain('unsafe-eval');
  });

  it('allows eval only in development (React debugging)', () => {
    expect(development.get('script-src')).toContain("'unsafe-eval'");
    expect(development.get('script-src')).not.toContain('unsafe-inline');
  });

  it('allows inline styles (popup positioning) but no style URLs from other sites', () => {
    expect(production.get('style-src')).toBe("'self' 'unsafe-inline'");
    expect(development.get('style-src')).toBe("'self' 'unsafe-inline'");
  });

  it('locks down framing, plugins, base URLs and outside connections', () => {
    for (const policy of [production, development]) {
      expect(policy.get('frame-ancestors')).toBe("'none'");
      expect(policy.get('frame-src')).toBe("'none'");
      expect(policy.get('object-src')).toBe("'none'");
      expect(policy.get('base-uri')).toBe("'none'");
      expect(policy.get('connect-src')).toBe("'self'");
      expect(policy.get('default-src')).toBe("'self'");
      expect(policy.get('form-action')).toBe("'self'");
    }
  });

  it('upgrades insecure requests only when asked (HTTPS, not localhost)', () => {
    expect(production.has('upgrade-insecure-requests')).toBe(true);
    expect(development.has('upgrade-insecure-requests')).toBe(false);
  });
});

describe('createNonce', () => {
  it('makes a fresh base64 value each time', () => {
    const nonces = new Set(Array.from({ length: 50 }, () => createNonce()));
    expect(nonces.size).toBe(50);
    for (const nonce of nonces) expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  });
});
