import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadApiConfig } from '../src/config.ts';

const base = { DATABASE_URL: 'postgres://u:p@localhost:5433/db' };

describe('API configuration', () => {
  it('defaults to 127.0.0.1:4000', () => {
    const config = loadApiConfig(base);
    expect([config.API_HOST, config.API_PORT]).toEqual(['127.0.0.1', 4000]);
  });

  it('rejects a host name as API_HOST', () => {
    expect(() => loadApiConfig({ ...base, API_HOST: 'example.com' })).toThrow('API_HOST');
  });

  it('rejects an invalid port', () => {
    expect(() => loadApiConfig({ ...base, API_PORT: '99999' })).toThrow('API_PORT');
  });

  it('trusts no proxy unless TRUST_PROXY_HOPS says so', () => {
    expect(loadApiConfig(base).TRUST_PROXY_HOPS).toBe(0);
    expect(loadApiConfig({ ...base, TRUST_PROXY_HOPS: '2' }).TRUST_PROXY_HOPS).toBe(2);
  });

  it.each(['-1', '1.5', 'all', '6'])('rejects TRUST_PROXY_HOPS=%s', (value) => {
    expect(() => loadApiConfig({ ...base, TRUST_PROXY_HOPS: value })).toThrow(
      'TRUST_PROXY_HOPS',
    );
  });

  it('refuses to start in production with mock payments (acceptance criterion 7)', () => {
    const server = fileURLToPath(new URL('../src/server.ts', import.meta.url));
    const result = spawnSync(process.execPath, [server], {
      env: {
        PATH: process.env.PATH ?? '',
        ...base,
        NODE_ENV: 'production',
        PAYMENT_MODE: 'mock',
      },
      encoding: 'utf8',
      timeout: 15_000,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      'PAYMENT_MODE: must not be "mock" when NODE_ENV=production',
    );
  });
});
